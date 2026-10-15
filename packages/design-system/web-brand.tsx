import { Box } from '@mui/material';

export const uefLogoPath = '/brand/logo-horizontal.png';

/** Crops the university seal from the supplied full lockup for compact marks. */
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
      aria-label="Logo Trường Đại học Kinh tế - Tài chính Thành phố Hồ Chí Minh"
      sx={{
        width,
        height,
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
        bgcolor: background,
        borderRadius: background === 'transparent' ? 0 : 1,
      }}
    >
      <Box
        component="img"
        src={src}
        alt=""
        sx={{
          position: 'absolute',
          width: height * 3.37,
          maxWidth: 'none',
          height: 'auto',
          top: 0,
          left: '50%',
          transform: 'translateX(-50%)',
        }}
      />
    </Box>
  );
}
