ALTER TABLE public.wishlist_items
  ADD COLUMN IF NOT EXISTS is_cagnotte boolean NOT NULL DEFAULT false;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS wishlist_item_id uuid
  REFERENCES public.wishlist_items(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS payments_wishlist_item_id_idx
  ON public.payments (wishlist_item_id)
  WHERE wishlist_item_id IS NOT NULL;
