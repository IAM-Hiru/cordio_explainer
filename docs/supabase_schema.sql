-- CardioExplain AI Supabase PostgreSQL Schema
-- Run this script in your Supabase SQL Editor when enabling Supabase persistence.

create table if not exists public.user_profiles (
    id uuid primary key default gen_random_uuid(),
    email text unique not null,
    full_name text not null,
    password_hash text not null,
    role text not null default 'user',
    created_at timestamptz not null default now()
);

create table if not exists public.prediction_history (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.user_profiles(id) on delete set null,
    user_email text,
    created_at timestamptz not null default now(),
    model_name text not null,
    predicted_class integer not null check (predicted_class in (0, 1)),
    predicted_label text not null,
    probability double precision,
    is_calibrated boolean not null default true,
    risk_tier text not null,
    is_synthetic_demo boolean not null default false,
    inputs_json jsonb not null,
    top_factors_json jsonb not null,
    shap_payload_json jsonb not null
);

create table if not exists public.saved_reports (
    id uuid primary key default gen_random_uuid(),
    prediction_id uuid references public.prediction_history(id) on delete cascade,
    user_id uuid references public.user_profiles(id) on delete set null,
    file_name text not null,
    created_at timestamptz not null default now(),
    model_name text not null,
    predicted_label text not null
);

alter table public.user_profiles enable row level security;
alter table public.prediction_history enable row level security;
alter table public.saved_reports enable row level security;
