import { brandIcon } from "@/lib/brandIcon";

// The icon iPhones use on the home screen (Apple adds its own rounded corners)
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return brandIcon(180, { rounded: false, mark: 0.92 });
}