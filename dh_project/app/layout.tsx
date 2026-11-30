import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '석탑대동제 지식그래프 | D팀',
  description: '2025·2026 고려대학교 석탑대동제 GraphRAG 실습',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
