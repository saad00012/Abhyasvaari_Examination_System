import { ImageResponse } from 'next/og';

export const alt = 'Abhyasvaari — अभ्यासाची वारी, यशाच्या दारी';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #000080 0%, #0F172A 60%, #138808 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: 999,
              background: '#000080',
              border: '3px solid #FF9933',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="58" height="58" viewBox="0 0 120 120" fill="none">
              <rect x="57" y="20" width="6" height="60" rx="3" fill="#FFFFFF" />
              <path d="M63 24 L98 34 L84 41.5 L98 49.5 L63 53 Z" fill="#FF9933" />
              <path d="M20 70 C32 64, 46 66, 57 73 V90 C46 83, 32 81, 20 86 Z" fill="#FFFFFF" />
              <path d="M100 70 C88 64, 74 66, 63 73 V90 C74 83, 88 81, 100 86 Z" fill="#138808" />
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 44, fontWeight: 800, letterSpacing: -0.5 }}>
              <span style={{ color: '#FF9933' }}>Abhyas</span>
              <span style={{ color: '#4ADE80' }}>vaari</span>
            </div>
            <div style={{ fontSize: 20, color: '#E2E8F0', fontWeight: 700 }}>
              Journey of Study, Doorway to Success
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 940 }}>
          <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.12, letterSpacing: -1 }}>
            MPSC, SSC, Railway, Banking &amp; Police Bharti Preparation
          </div>
          <div style={{ fontSize: 26, color: '#E2E8F0', lineHeight: 1.35 }}>
            Mock Tests · Previous Year Papers · Structured Study Notes · Daily Quiz
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, fontSize: 20, fontWeight: 700 }}>
          <div style={{ background: 'rgba(255,153,51,0.32)', padding: '10px 22px', borderRadius: 999 }}>
            Full-Length Mocks
          </div>
          <div style={{ background: 'rgba(255,255,255,0.16)', padding: '10px 22px', borderRadius: 999 }}>
            PYQs &amp; Live Ranks
          </div>
          <div style={{ background: 'rgba(19,136,8,0.45)', padding: '10px 22px', borderRadius: 999 }}>
            Marathi · English · Hindi
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
