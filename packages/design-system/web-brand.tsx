import { Box } from '@mui/material';

export const uefLogoPath = '/brand/logo-horizontal.png';

/** Shows the full university mark without clipping any part of the seal or wordmark. */
export function UefLogoMark({
  height = 40,
  background = '#fff',
  src = uefLogoPath,
}: {
  height?: number;
  background?: string;
  src?: string;
}) {
  const width = height * 1.42;
  return (
    <Box
      role="img"
      aria-label="UEF"
      sx={{
        width,
        height,
        display: 'grid',
        placeItems: 'center',
        boxSizing: 'border-box',
        p: 0,
        flexShrink: 0,
        bgcolor: background,
        borderRadius: 0,
      }}
    >
      <Box
        component="img"
        src={src}
        alt=""
        sx={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
        }}
      />
    </Box>
  );
}
