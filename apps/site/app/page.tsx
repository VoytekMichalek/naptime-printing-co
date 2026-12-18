import { getProducts } from "../src/lib/catalogue";
import { ProductGrid } from "../src/components/product-grid";
import { ShopIntro } from "../src/components/shop-intro";
export const metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";
export default async function Home() {
  const products = await getProducts();
  return (
    <>
      <ShopIntro />
      <ProductGrid products={products} />
    </>
  );
}
