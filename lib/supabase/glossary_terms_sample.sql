-- Glossary term import template and representative examples.
-- Run after the glossary_language_category schema migration.
-- Change slugs as needed; rerunning safely updates matching slugs.

BEGIN;

INSERT INTO public.guide_glossary_terms (
  slug,
  term,
  short_meaning,
  meaning,
  details,
  language,
  category,
  sort_order,
  is_published
)
VALUES
  (
    'afya-bora-mashinani',
    'Afya Bora Mashinani',
    'A project which aims to ensure improved health at the grassroots level.',
    'A project which aims to ensure improved health at the grassroots level.',
    'A community-based approach focused on improving access to quality health services at the grassroots level.',
    'sw',
    'Health and Public Services',
    10,
    true
  ),
  (
    'boda-boda',
    'Boda Boda',
    'A bicycle or motorcycle used as a taxi for carrying passengers or goods.',
    'A bicycle or motorcycle used as a taxi for carrying passengers or goods.',
    'A common form of informal public transport in Kenya, typically using a bicycle or motorcycle to carry passengers or goods.',
    'sw',
    'Transport and Mobility',
    20,
    true
  ),
  (
    'bandas',
    'Bandas',
    'Means “hut”; often refers to rudimentary bungalows made from wood and earth.',
    'Means “hut” but is often used to refer to rudimentary bungalows made from wood and earth.',
    'The word means “hut” and may be used in local contexts to describe simple bungalows made from materials such as wood and earth.',
    'sw',
    'Culture and Everyday Terms',
    30,
    true
  ),
  (
    'chama',
    'Chama',
    'An association or club whose members pool funds and invest jointly.',
    'An association or club where people with similar interests or professions come together to pool funds and invest jointly.',
    'A member-based savings or investment group. Members contribute funds and may use them for joint investment or other agreed purposes.',
    'sw',
    'Finance and Community Groups',
    40,
    true
  ),
  (
    'tax-and-customs-fraud',
    'Tax and customs fraud',
    'Deliberate evasion of taxes, duties and regulatory obligations on goods crossing borders.',
    'Deliberate evasion of taxes, duties and regulatory obligations on goods crossing borders. It can happen within formal trading channels, unlike conventional smuggling.',
    'This includes deliberate misrepresentation or concealment to avoid tax, customs duties or regulatory obligations. It may take place through formal trade channels and is distinct from conventional smuggling.',
    'en',
    'Customs, Tax and Border-Related Terms',
    50,
    true
  ),
  (
    'undervaluation-under-invoicing',
    'Undervaluation / under-invoicing',
    'Declaring imported goods below their true customs value to reduce duties and taxes.',
    'Declaring imported goods below their true customs value to reduce duties and taxes.',
    'An importer or other party reports a value lower than the true transaction or customs value, reducing the duties and taxes assessed on the goods.',
    'en',
    'Customs, Tax and Border-Related Terms',
    60,
    true
  ),
  (
    'tariff-misclassification',
    'Tariff misclassification',
    'Assigning goods to the wrong tariff category to obtain a lower duty rate or avoid restrictions.',
    'Assigning goods to the wrong tariff category to get a lower duty rate or avoid restrictions.',
    'Goods are declared under an incorrect tariff classification, potentially resulting in lower duties or evasion of applicable restrictions.',
    'en',
    'Customs, Tax and Border-Related Terms',
    70,
    true
  ),
  (
    'substandard-product',
    'Substandard product',
    'A genuine product that fails a prescribed quality or safety standard.',
    'Genuine in origin but fails a prescribed quality or safety standard.',
    'A product that is authentic and not counterfeit but does not meet one or more required quality, performance or safety standards.',
    'en',
    'Product Quality and Integrity Terms',
    80,
    true
  ),
  (
    'illicit-financial-flows-and-money-laundering',
    'Illicit Financial Flows (IFFs) and money laundering',
    'A cross-cutting dimension involving proceeds from unlawful economic activity.',
    'A cross-cutting dimension covering the generation, transfer, concealment or integration of proceeds from unlawful economic activity.',
    'This covers the generation, movement, concealment or integration of proceeds from unlawful economic activity, including mechanisms associated with money laundering.',
    'en',
    'Financial Crime Terms',
    90,
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  term = EXCLUDED.term,
  short_meaning = EXCLUDED.short_meaning,
  meaning = EXCLUDED.meaning,
  details = EXCLUDED.details,
  language = EXCLUDED.language,
  category = EXCLUDED.category,
  sort_order = EXCLUDED.sort_order,
  is_published = EXCLUDED.is_published,
  updated_at = now();

COMMIT;
