import type { MetadataRoute } from 'next/dist/types';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'ToonPlayer',
        short_name: 'ToonPlayer',
        description: 'Discover information about anime, movies and television series.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#07080c',
        theme_color: '#0b0b0f',
        orientation: 'any',
        categories: ['entertainment', 'multimedia', 'video'],
        icons: [
            {
                src: '/icon.svg',
                sizes: 'any',
                type: 'image/svg+xml',
                purpose: 'any',
            },
            {
                src: '/icon-192x192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icon-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
            {
                src: '/icon-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/apple-touch-icon.png',
                sizes: '180x180',
                type: 'image/png',
                purpose: 'any',
            },
        ],
    };
}
