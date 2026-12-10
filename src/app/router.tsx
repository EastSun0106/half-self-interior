import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { AccessGuard, EditGuard } from '@/app/AccessGuard';
import { AppShell, type RouteHandle } from '@/app/AppShell';
import { RouteError } from '@/app/RouteError';
import { JoinPage } from '@/features/access/JoinPage';
import { StartPage } from '@/features/access/StartPage';
import { MainPage } from '@/features/main/MainPage';
import { AlbumPage } from '@/features/photos/AlbumPage';
import { NewProjectPage } from '@/features/project/NewProjectPage';
import { SettingsPage } from '@/features/project/SettingsPage';
import { ProcessDetailPage } from '@/features/quotes/ProcessDetailPage';
import { QuoteFormPage } from '@/features/quotes/QuoteFormPage';

// 컴포넌트 스토리 페이지: 개발 모드에서만 번들에 포함된다
const UiPage = import.meta.env.DEV ? lazy(() => import('@/dev/UiPage')) : null;

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { path: '/start', element: <StartPage /> },
      { path: '/new', element: <NewProjectPage />, handle: { wide: true } satisfies RouteHandle },
      { path: '/join/:code', element: <JoinPage /> },
      {
        element: <AccessGuard />,
        children: [
          { path: '/', element: <MainPage />, handle: { wide: true } satisfies RouteHandle },
          { path: '/process/:processId', element: <ProcessDetailPage /> },
          { path: '/album', element: <AlbumPage /> },
          {
            // 보기 전용 링크로는 들어갈 수 없는 화면
            element: <EditGuard />,
            children: [
              {
                path: '/process/:processId/quotes/new',
                element: <QuoteFormPage />,
                handle: { wide: true } satisfies RouteHandle,
              },
              {
                path: '/process/:processId/quotes/:quoteId',
                element: <QuoteFormPage />,
                handle: { wide: true } satisfies RouteHandle,
              },
              { path: '/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      ...(UiPage
        ? [
            {
              path: '/__ui',
              element: (
                <Suspense fallback={null}>
                  <UiPage />
                </Suspense>
              ),
            },
          ]
        : []),
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
