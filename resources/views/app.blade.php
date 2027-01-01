@php
    $seoPath = '/' . ltrim(request()->path(), '/');
    if ($seoPath === '//') {
        $seoPath = '/';
    }
    $seoPages = config('seo.pages', []);
    $seoDefault = config('seo.default', []);
    $seo = $seoPages[$seoPath] ?? null;
    if (!$seo) {
        foreach ($seoPages as $path => $meta) {
            if (strcasecmp($path, $seoPath) === 0) {
                $seo = $meta;
                break;
            }
        }
    }
    $seoTitle = $seo['title'] ?? ($seoDefault['title'] ?? config('app.name', 'The 900'));
    $seoDescription = $seo['description'] ?? ($seoDefault['description'] ?? '');
    $seoBaseUrl = rtrim(config('seo.url', url('/')), '/');
    $seoCanonical = $seoPath === '/' ? $seoBaseUrl . '/' : $seoBaseUrl . $seoPath;
    $seoImage = config('seo.image');
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title inertia>{{ $seoTitle }}</title>
    <!-- <link rel="icon" type="image/x-icon" href="/img/the900_logo-black.svg"> -->
    <link rel="icon" type="image/x-icon" href="/img/the900_logo-golden.svg">

    <!-- SEO Meta Directives & Open Graph Defaults -->
    @if($seoDescription)
    <meta name="description" content="{{ $seoDescription }}" inertia="description">
    @endif
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="{{ $seoCanonical }}">
    <meta property="og:locale" content="{{ str_replace('_', '-', app()->getLocale()) }}">
    <meta property="og:site_name" content="{{ config('app.name', 'The 900') }}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="{{ $seoTitle }}" inertia="og:title">
    @if($seoDescription)
    <meta property="og:description" content="{{ $seoDescription }}" inertia="og:description">
    @endif
    <meta property="og:url" content="{{ $seoCanonical }}">
    @if($seoImage)
    <meta property="og:image" content="{{ $seoImage }}">
    @endif
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{{ $seoTitle }}" inertia="twitter:title">
    @if($seoDescription)
    <meta name="twitter:description" content="{{ $seoDescription }}" inertia="twitter:description">
    @endif

    @include('seo.schema')

    <!-- Performance & Preconnect (SEO / Core Web Vitals Optimization) -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="preconnect" href="https://www.clarity.ms">
    <link rel="dns-prefetch" href="https://www.clarity.ms">

    <!-- Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=Montserrat:wght@300;400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=figtree:400,500,600&display=swap" rel="stylesheet" />
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <!-- Microsoft Clarity (Async & Non-Blocking for SEO & Page Speed) -->
    <script type="text/javascript">
        (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
        })(window, document, "clarity", "script", "xmzr7cpj78");
    </script>

    <!-- Scripts -->
    @routes
    @viteReactRefresh
    @vite(['resources/js/app.jsx', "resources/js/Pages/{$page['component']}.jsx"])
    @inertiaHead
    <style>
        html {
            overflow-x: hidden;
        }
    </style>
</head>


<body class="font-sans antialiased">
    @inertia
</body>

</html>