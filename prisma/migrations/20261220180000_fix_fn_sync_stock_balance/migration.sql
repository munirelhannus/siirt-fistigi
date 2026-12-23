CREATE OR REPLACE FUNCTION public.fn_sync_stock_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_delta NUMERIC(18,3);
BEGIN
  v_delta := CASE NEW."movement_type"
    WHEN 'Giris' THEN NEW."quantity"
    WHEN 'DuzeltmeGiris' THEN NEW."quantity"
    WHEN 'Cikis' THEN -NEW."quantity"
    WHEN 'DuzeltmeCikis' THEN -NEW."quantity"
    WHEN 'IptalTersHareket' THEN -NEW."quantity"
    ELSE NULL
  END;

  IF v_delta IS NULL THEN
    RAISE EXCEPTION 'INVALID_MOVEMENT_TYPE: %', NEW."movement_type";
  END IF;

  INSERT INTO "stock_balances" ("quality_id", "available_quantity", "updated_at")
  VALUES (NEW."quality_id", GREATEST(v_delta, 0), NOW())
  ON CONFLICT ("quality_id") DO UPDATE
  SET
    "available_quantity" = "stock_balances"."available_quantity" + v_delta,
    "updated_at" = NOW();

  IF (SELECT "available_quantity" FROM "stock_balances" WHERE "quality_id" = NEW."quality_id") < 0 THEN
    RAISE EXCEPTION 'NEGATIVE_STOCK_NOT_ALLOWED: Stok miktari negatif olamaz.';
  END IF;

  RETURN NEW;
END;
$function$;