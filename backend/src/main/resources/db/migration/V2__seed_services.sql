-- Starter service catalogue. Prices in INR (before 18% GST). Edit from the admin dashboard.
INSERT INTO service_items (code, name, description, pest_type, category, pricing_unit, base_price, unit_price, gst_rate, duration_minutes, warranty_days, chemicals, active) VALUES
('COCKROACH-RES', 'Cockroach Control', 'Odourless gel treatment for kitchens and bathrooms. Safe for kids and pets.', 'COCKROACH', 'RESIDENTIAL', 'PER_BHK', 999, 300, 18, 60, 90, 'Gel bait (Fipronil 0.05%)', TRUE),
('TERMITE-RES', 'Termite Treatment (Drill-Fill-Seal)', 'Post-construction anti-termite treatment with drilling along wall-floor junctions.', 'TERMITE', 'RESIDENTIAL', 'PER_BHK', 3999, 1500, 18, 240, 365, 'Imidacloprid 30.5% SC', TRUE),
('BEDBUG-RES', 'Bed Bug Treatment', 'Two-visit spray treatment for beds, sofas and furniture.', 'BEDBUG', 'RESIDENTIAL', 'PER_BHK', 1999, 600, 18, 90, 30, 'Deltamethrin 2.5% WP', TRUE),
('MOSQUITO-RES', 'Mosquito Control', 'Indoor residual spray and outdoor fogging around the premises.', 'MOSQUITO', 'BOTH', 'PER_BHK', 899, 250, 18, 45, 30, 'Cypermethrin 10% EC', TRUE),
('RODENT-RES', 'Rodent Control', 'Bait stations and glue boards with entry-point proofing advice.', 'RODENT', 'BOTH', 'FLAT', 1499, 0, 18, 60, 30, 'Bromadiolone 0.005% bait', TRUE),
('GENERAL-RES', 'General Pest Control', 'Covers cockroaches, ants, spiders and silverfish.', 'GENERAL', 'RESIDENTIAL', 'PER_BHK', 1199, 350, 18, 75, 60, 'Gel + residual spray', TRUE),
('GENERAL-COM', 'Commercial General Pest Management', 'For offices, shops and showrooms. Priced per sq ft with a minimum charge.', 'GENERAL', 'COMMERCIAL', 'PER_SQFT', 2500, 1.20, 18, 120, 30, 'Gel + residual spray', TRUE),
('FOOD-COM', 'Restaurant & Kitchen Pest Management', 'FSSAI-friendly pest management for restaurants, cloud kitchens and food units.', 'GENERAL', 'COMMERCIAL', 'PER_SQFT', 3500, 2.00, 18, 150, 30, 'Gel bait, flying insect control', TRUE),
('TERMITE-COM', 'Commercial Anti-Termite Treatment', 'Anti-termite treatment for offices, warehouses and factories.', 'TERMITE', 'COMMERCIAL', 'PER_SQFT', 10000, 4.00, 18, 480, 365, 'Imidacloprid 30.5% SC', TRUE),
('DISINFECT-COM', 'Disinfection & Sanitisation', 'Hospital-grade disinfection by fogging.', 'DISINFECTION', 'BOTH', 'PER_SQFT', 1500, 0.80, 18, 90, 0, 'Quaternary ammonium compound', TRUE);
