export const uefLogoPath = "/brand/logo-horizontal.png";
export function UefLogoMark({
  height = 40,
  src = uefLogoPath,
}: {
  height?: number;
  background?: string;
  src?: string;
}) {
  return (
    <img
      src={src}
      alt="UEF"
      style={{ height, width: height * 1.42, objectFit: "contain" }}
    />
  );
}
