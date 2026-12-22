import { brandIcon } from "@/lib/brandIcon";

// The app icons listed in manifest.js: /icons/icon-192.png, /icons/icon-512.png, /icons/maskable-512.png
const ICONS = {
  "icon-192.png": [192, {}],
  "icon-512.png": [512, {}],
  "maskable-512.png": [512, { rounded: false, mark: 0.78 }],
};

export function generateStaticParams() {
  return Object.keys(ICONS).map((file) => ({ file }));
}

export async function GET(request, { params }) {
  const { file } = await params;
  const icon = ICONS[file];
  if (!icon) return new Response("Not found", { status: 404 });
  return brandIcon(icon[0], icon[1]);
}