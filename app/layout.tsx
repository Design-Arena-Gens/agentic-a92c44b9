import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'JARVIS - Personal AI Assistant',
  description: 'Your intelligent assistant for daily tasks and e-commerce catalog management',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
