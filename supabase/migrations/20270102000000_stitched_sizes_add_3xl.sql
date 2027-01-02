-- Add 3XL to standard stitched sizes (M, L, XL, XXL, 3XL). Denim waist sizes and Free Size are untouched.
ALTER TABLE public.products
  ALTER COLUMN sizes SET DEFAULT ARRAY['M', 'L', 'XL', 'XXL', '3XL'];

-- Existing stitched products using the standard M–XXL range get a 3XL variant row at zero stock,
-- ready for the shop to fill in.
INSERT INTO public.product_variants (product_id, stitching, size, stock, is_active, sort_order)
SELECT v.product_id, 'stitched', '3XL', 0, true, GREATEST(MAX(v.sort_order) + 1, 5)
  FROM public.product_variants v
  JOIN public.products p ON p.id = v.product_id
 WHERE v.stitching = 'stitched'
   AND p.sizes @> ARRAY['M', 'L', 'XL', 'XXL']
   AND NOT ('3XL' = ANY(p.sizes))
 GROUP BY v.product_id
ON CONFLICT (product_id, stitching, size) DO NOTHING;

UPDATE public.products
   SET sizes = array_append(sizes, '3XL'),
       updated_at = now()
 WHERE sizes @> ARRAY['M', 'L', 'XL', 'XXL']
   AND NOT ('3XL' = ANY(sizes));
