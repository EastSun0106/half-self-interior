import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';

import '@/styles/globals.css';
import { Providers } from '@/app/providers';
import { router } from '@/app/router';

// iOS Safari·홈 화면 앱은 터치 리스너가 하나도 없으면 :active(누르는 중) 스타일을 적용하지 않는다
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
