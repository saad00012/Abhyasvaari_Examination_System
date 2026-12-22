import { ImageResponse } from 'next/og';

export const size = {
  width: 32,
  height: 32,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#000080',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 16,
        }}
      >
        <svg width="24" height="24" viewBox="0 0 120 120" fill="none">
          <rect x="56" y="18" width="7" height="62" rx="3" fill="#FFFFFF" />
          <path d="M63 22 L102 33 L86 41 L102 50 L63 54 Z" fill="#FF9933" />
          <path d="M18 70 C30 64, 45 66, 56 74 V92 C45 84, 30 82, 18 88 Z" fill="#FFFFFF" />
          <path d="M102 70 C90 64, 75 66, 63 74 V92 C75 84, 90 82, 102 88 Z" fill="#138808" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
