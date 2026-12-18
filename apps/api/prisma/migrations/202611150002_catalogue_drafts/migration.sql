-- Approved product names only. No unconfirmed prices, photographs or promises.
-- Preserve any draft already prepared by local setup or the owners.
INSERT INTO "Product" ("id", "name", "slug", "category", "sortOrder", "updatedAt") VALUES
('d9536ef1-ae52-4ead-9b32-001f94bfc001', 'Bubble letters (small)', 'bubble-letters-small', 'Bubble letters', 0, CURRENT_TIMESTAMP),
('d9536ef1-ae52-4ead-9b32-001f94bfc002', 'Bubble letters (large)', 'bubble-letters-large', 'Bubble letters', 1, CURRENT_TIMESTAMP),
('d9536ef1-ae52-4ead-9b32-001f94bfc003', 'Santa Board', 'santa-board', 'Boards', 2, CURRENT_TIMESTAMP),
('d9536ef1-ae52-4ead-9b32-001f94bfc004', 'First / Last Day Board', 'first-last-day-board', 'Boards', 3, CURRENT_TIMESTAMP),
('d9536ef1-ae52-4ead-9b32-001f94bfc005', 'Christmas baubles', 'christmas-baubles', 'Christmas', 4, CURRENT_TIMESTAMP),
('d9536ef1-ae52-4ead-9b32-001f94bfc006', 'Christmas Dog Baubles', 'christmas-dog-baubles', 'Christmas', 5, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;
