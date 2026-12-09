-- Public website: per-service page content and enquiry (lead) capture.

ALTER TABLE service_items ADD COLUMN slug VARCHAR(60);
ALTER TABLE service_items ADD COLUMN tagline VARCHAR(300);
-- One item per line
ALTER TABLE service_items ADD COLUMN signs VARCHAR(2000);
ALTER TABLE service_items ADD COLUMN inclusions VARCHAR(2000);
ALTER TABLE service_items ADD COLUMN image_url VARCHAR(300);

UPDATE service_items SET slug = 'cockroach-control',
  tagline = 'Advanced gel bait treatment that targets cockroaches at the source. Safe for your family, pets and kitchen.',
  signs = 'Droppings (small black specks) in cabinets, shelves and floor
Unusual musty smell in the kitchen or pantry
Cockroaches seen at night
Grease marks or smear trails near corners
Egg cases (ootheca) in dark, hidden areas',
  inclusions = 'Odourless gel treatment of kitchen and bathrooms
1 follow-up visit included
90-day service warranty'
  WHERE code = 'COCKROACH-RES';

UPDATE service_items SET slug = 'termite-treatment',
  tagline = 'Drill-fill-seal anti-termite treatment that protects your walls, woodwork and furniture from hidden damage.',
  signs = 'Mud tubes on walls, foundations or door frames
Hollow-sounding or soft wood
Discarded wings near windows and lights
Small piles of fine wood dust
Doors and windows that suddenly stick',
  inclusions = 'Inspection of walls, woodwork and furniture
Drilling and chemical injection along wall-floor joints
1-year service warranty'
  WHERE code = 'TERMITE-RES';

UPDATE service_items SET slug = 'bed-bug-treatment',
  tagline = 'Targeted two-visit treatment for beds, sofas and furniture so your family can sleep worry-free.',
  signs = 'Itchy bites in a line or cluster after sleeping
Tiny rust-coloured spots on sheets and mattresses
Live bugs in mattress seams and bed joints
A sweet, musty odour in the bedroom
Shed skins near beds and sofas',
  inclusions = 'Two treatment visits, 2 weeks apart
Beds, sofas, curtains and furniture covered
30-day service warranty'
  WHERE code = 'BEDBUG-RES';

UPDATE service_items SET slug = 'mosquito-control',
  tagline = 'Indoor residual spray and outdoor fogging to cut mosquito breeding and protect your family from dengue and malaria.',
  signs = 'Frequent bites, especially at dawn and dusk
Stagnant water in pots, tanks or drains
Larvae visible in standing water
Buzzing around beds at night
Mosquitoes resting on walls and in dark corners',
  inclusions = 'Indoor residual spray
Outdoor fogging around the premises
30-day service warranty'
  WHERE code = 'MOSQUITO-RES';

UPDATE service_items SET slug = 'rodent-control',
  tagline = 'Bait stations, glue boards and entry-point proofing to keep your home safe, hygienic and damage-free.',
  signs = 'Droppings near food, drawers or under sinks
Gnaw marks on wires, packets or furniture
Scratching sounds in walls or ceilings at night
Greasy rub marks along walls
Nests of shredded paper or cloth',
  inclusions = 'Tamper-proof bait stations
Entry-point inspection and proofing advice
30-day service warranty'
  WHERE code = 'RODENT-RES';

UPDATE service_items SET slug = 'general-pest-control',
  tagline = 'One visit that covers cockroaches, ants, spiders and silverfish across your home.',
  signs = 'Ants trailing into the kitchen
Spider webs in corners and ceilings
Silverfish in cupboards and books
Occasional cockroach sightings',
  inclusions = 'Gel and residual spray treatment
Kitchen, bathrooms and living areas
60-day service warranty'
  WHERE code = 'GENERAL-RES';

UPDATE service_items SET slug = 'commercial-pest-management',
  tagline = 'Scheduled pest management for offices, shops and showrooms with a report after every visit.',
  signs = 'Pests seen by staff or customers
Droppings in storage or pantry areas
Damaged stock or packaging',
  inclusions = 'Site survey and pest management plan
Service report after every visit
Annual contract available'
  WHERE code = 'GENERAL-COM';

UPDATE service_items SET slug = 'restaurant-pest-management',
  tagline = 'FSSAI-friendly pest management for restaurants, cloud kitchens and food units.',
  signs = 'Cockroaches in kitchen equipment or drains
Flies near food preparation areas
Rodent droppings in dry storage',
  inclusions = 'Gel baiting and flying insect control
Documentation for food safety audits
Annual contract available'
  WHERE code = 'FOOD-COM';

UPDATE service_items SET slug = 'commercial-termite-treatment',
  tagline = 'Anti-termite treatment for offices, warehouses and factories.',
  signs = 'Mud tubes on walls and columns
Damaged pallets, doors or furniture
Discarded wings near lights',
  inclusions = 'Site inspection
Drill-fill-seal treatment
1-year service warranty'
  WHERE code = 'TERMITE-COM';

UPDATE service_items SET slug = 'disinfection-sanitisation',
  tagline = 'Hospital-grade fogging disinfection for homes, offices and public spaces.',
  signs = 'Recent illness in the home or office
High-traffic shared spaces
Moving into a new property',
  inclusions = 'Fogging with quaternary ammonium disinfectant
All rooms and common areas'
  WHERE code = 'DISINFECT-COM';

UPDATE service_items SET slug = LOWER(code) WHERE slug IS NULL;
CREATE UNIQUE INDEX idx_service_slug ON service_items(slug);

CREATE TABLE enquiries (
    id              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    reference       VARCHAR(30)   NOT NULL UNIQUE,
    name            VARCHAR(120)  NOT NULL,
    phone           VARCHAR(15)   NOT NULL,
    city            VARCHAR(80),
    pest_type       VARCHAR(60),
    message         VARCHAR(500),
    source          VARCHAR(20)   NOT NULL,   -- CONTACT / INSPECTION
    preferred_date  DATE,
    status          VARCHAR(20)   NOT NULL,   -- NEW / CONTACTED / CONVERTED / CLOSED
    admin_notes     VARCHAR(1000),
    created_at      TIMESTAMP     NOT NULL
);
CREATE INDEX idx_enquiries_phone ON enquiries(phone);
CREATE INDEX idx_enquiries_status ON enquiries(status);
