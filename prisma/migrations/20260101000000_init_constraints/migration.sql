CREATE UNIQUE INDEX IF NOT EXISTS "ux_stock_movements_delivery_entry_once"
ON "stock_movements" ("delivery_id")
WHERE "delivery_id" IS NOT NULL AND "movement_type" = 'Giris';

CREATE UNIQUE INDEX IF NOT EXISTS "ux_stock_movements_reversal_once"
ON "stock_movements" ("reversal_of_movement_id")
WHERE "reversal_of_movement_id" IS NOT NULL AND "movement_type" = 'IptalTersHareket';

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "price_history"
ADD CONSTRAINT "ex_price_history_no_overlap"
EXCLUDE USING gist (
  "quality_id" WITH =,
  tsrange("valid_from", COALESCE("valid_to", 'infinity'::timestamp), '[)') WITH &&
);

ALTER TABLE "deliveries"
  ADD CONSTRAINT "ck_deliveries_weights_and_net"
  CHECK (
    "gross_weight" > 0
    AND "tare_weight" >= 0
    AND "gross_weight" > "tare_weight"
    AND "net_weight" = ("gross_weight" - "tare_weight")
    AND "net_weight" > 0
    AND "total_amount" >= 0
  );

ALTER TABLE "price_history"
  ADD CONSTRAINT "ck_price_history_unit_price_positive" CHECK ("unit_price" > 0);

ALTER TABLE "advances"
  ADD CONSTRAINT "ck_advances_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "deductions"
  ADD CONSTRAINT "ck_deductions_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "ck_deductions_reason_not_empty" CHECK (length(btrim("reason")) > 0);

ALTER TABLE "payments"
  ADD CONSTRAINT "ck_payments_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "ck_stock_movements_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "ck_stock_movements_reversal_link"
  CHECK (
    "movement_type" <> 'IptalTersHareket'
    OR ("delivery_id" IS NOT NULL AND "reversal_of_movement_id" IS NOT NULL)
  );

ALTER TABLE "stock_balances"
  ADD CONSTRAINT "ck_stock_balances_non_negative" CHECK ("available_quantity" >= 0);

CREATE OR REPLACE FUNCTION fn_sync_stock_balance()
RETURNS TRIGGER AS $$
DECLARE
  v_delta NUMERIC(18,3);
BEGIN
  v_delta := CASE
    WHEN NEW."movement_type" IN ('Giris', 'DuzeltmeGiris') THEN NEW."quantity"
    ELSE -NEW."quantity"
  END;

  INSERT INTO "stock_balances" ("quality_id", "available_quantity", "updated_at")
  VALUES (NEW."quality_id", v_delta, NOW())
  ON CONFLICT ("quality_id") DO UPDATE
  SET
    "available_quantity" = "stock_balances"."available_quantity" + v_delta,
    "updated_at" = NOW();

  IF (SELECT "available_quantity" FROM "stock_balances" WHERE "quality_id" = NEW."quality_id") < 0 THEN
    RAISE EXCEPTION 'NEGATIVE_STOCK_NOT_ALLOWED: Stok miktari negatif olamaz.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_stock_balance ON "stock_movements";
CREATE TRIGGER trg_sync_stock_balance
AFTER INSERT ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION fn_sync_stock_balance();
