import { findImage } from "@/catalog/images";

export async function GET(_request: Request, { params }: RouteContext<"/images/[id]">) {
  const image = await findImage((await params).id);
  if (!image?.data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.contentType,
      // Vercel's CDN keeps a response only if it has s-maxage.
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
