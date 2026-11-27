create extension if not exists pgcrypto;

create type public.account_role as enum ('borrower','financier','admin');
create type public.invoice_status as enum ('draft','submitted','under_review','listed','funded','settled','rejected','disputed');
create type public.investment_status as enum ('active','repaid','defaulted','cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.account_role not null default 'borrower',
  demo_account boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  legal_name text not null,
  display_name text not null,
  gstin text,
  verification_status text not null default 'unverified',
  created_at timestamptz not null default now()
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  seller_business_id uuid not null references public.businesses(id) on delete cascade,
  invoice_number text not null,
  buyer_name text not null,
  buyer_gstin text,
  amount_paise bigint not null check (amount_paise >= 100000),
  invoice_date date not null,
  due_date date not null,
  document_path text,
  risk_rating text check (risk_rating in ('AAA','AA','A','BBB+','BBB')),
  risk_score smallint check (risk_score between 0 and 100),
  status public.invoice_status not null default 'submitted',
  funded_amount_paise bigint not null default 0 check (funded_amount_paise >= 0),
  demo_record boolean not null default false,
  created_at timestamptz not null default now(),
  unique (seller_business_id, invoice_number),
  check (due_date >= invoice_date)
);
create table public.investments (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid not null references public.profiles(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  amount_paise bigint not null check (amount_paise >= 100000),
  status public.investment_status not null default 'active',
  demo_record boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('demo_credit','demo_debit','investment','repayment','adjustment')),
  amount_paise bigint not null check (amount_paise > 0),
  description text not null,
  demo_record boolean not null default false,
  created_at timestamptz not null default now()
);
create index invoices_business_idx on public.invoices(seller_business_id);
create index investments_investor_idx on public.investments(investor_id);
create index wallet_transactions_user_idx on public.wallet_transactions(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.invoices enable row level security;
alter table public.investments enable row level security;
alter table public.wallet_transactions enable row level security;

create policy "profiles self read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "business owner read" on public.businesses for select to authenticated using (owner_id = auth.uid());
create policy "business owner insert" on public.businesses for insert to authenticated with check (owner_id = auth.uid());
create policy "business owner update" on public.businesses for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "borrower sees own invoices and listed marketplace" on public.invoices for select to authenticated using (
  exists(select 1 from public.businesses b where b.id = seller_business_id and b.owner_id = auth.uid())
  or (status in ('listed','funded') and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='financier'))
);
create policy "borrower inserts own invoice" on public.invoices for insert to authenticated with check (
  exists(select 1 from public.businesses b where b.id = seller_business_id and b.owner_id = auth.uid())
);
create policy "investor reads own investments" on public.investments for select to authenticated using (investor_id = auth.uid());
create policy "wallet owner reads own ledger" on public.wallet_transactions for select to authenticated using (user_id = auth.uid());

-- Atomic demo-only investment. It creates an investment and ledger debit in one transaction.
create or replace function public.create_demo_investment(p_invoice_id uuid, p_amount_paise bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_role public.account_role; v_invoice public.invoices%rowtype; v_balance bigint; v_investment public.investments%rowtype;
begin
  select role into v_role from public.profiles where id=auth.uid();
  if v_role <> 'financier' then raise exception 'Only financier accounts can invest'; end if;
  if p_amount_paise < 100000 then raise exception 'Minimum demo investment is ₹1,000'; end if;
  select * into v_invoice from public.invoices where id=p_invoice_id and status='listed' for update;
  if not found then raise exception 'Invoice is not open for demo investment'; end if;
  select coalesce(sum(case when transaction_type in ('demo_credit','repayment','adjustment') then amount_paise else -amount_paise end),0)
    into v_balance from public.wallet_transactions where user_id=auth.uid();
  if v_balance < p_amount_paise then raise exception 'Insufficient demo wallet balance'; end if;
  insert into public.investments(investor_id,invoice_id,amount_paise,demo_record)
    values(auth.uid(),p_invoice_id,p_amount_paise,true) returning * into v_investment;
  insert into public.wallet_transactions(user_id,transaction_type,amount_paise,description,demo_record)
    values(auth.uid(),'investment',p_amount_paise,'Demo investment in '||v_invoice.invoice_number,true);
  return to_jsonb(v_investment);
end; $$;
revoke all on function public.create_demo_investment(uuid,bigint) from public;
grant execute on function public.create_demo_investment(uuid,bigint) to authenticated;

-- Create the profile row on ordinary sign-up; demo seeding upserts role explicitly.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name,role) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','New user'),'borrower');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Private bucket for invoice evidence. Access policies should be tightened to the chosen document workflow before production.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('invoice-documents','invoice-documents',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do nothing;