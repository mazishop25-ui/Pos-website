# Operating workflow

1. Company operator selects/verifies a Store ID from Admin Panel.
2. POS fetches store name and metadata from Admin Panel and records the mapping.
3. Company operator provisions the Store App POS Connector using a short-lived one-time credential.
4. Product catalogue is created/approved in Admin Panel and synced into POS by stable Admin Panel product ID.
5. On receiving goods, operator selects the synced product and scans the manufacturer barcode. POS resolves the product, creates one internal Inventory Unit ID per physical unit, and prints/applies a unique QR/barcode label to each unit.
6. At offline checkout, scan each internal unit label in SELL mode. The API atomically changes only IN_STOCK units to SOLD; a repeated scan returns conflict and cannot double-deduct.
7. Online Mazi Shop orders reserve/consume units through the same inventory service. The exact reservation and fulfilment policy must be agreed with Admin Panel/store app API owners.
8. Inventory changes are sent to Admin Panel using an idempotent event/outbox integration once its API contract is supplied.
