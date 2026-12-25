'use client'
import dynamic from 'next/dynamic'
export const Atlas = dynamic(() => import('./Atlas'), { ssr: false })
export const Observatory = dynamic(() => import('./Observatory'), { ssr: false })
export const Workspace = dynamic(() => import('./Workspace'), { ssr: false })
export const Lab = dynamic(() => import('./Lab'), { ssr: false })
export const Curves = dynamic(() => import('./Curves'), { ssr: false })
export const CarbonLab = dynamic(() => import('./CarbonLab'), { ssr: false })
