import Document, { Html, Head, Main, NextScript } from 'next/document';

export default class MyDocument extends Document {
  render() {
    return (
      <Html lang="en" data-scroll-behavior="smooth">
        <Head>
          <meta charSet="utf-8" />
          <meta name="theme-color" content="#0a0e1a" />
          <meta name="application-name" content="SelfOS" />
          <meta name="description" content="SelfOS — Your personal growth operating system. Track habits, skills, time, and more." />
          <link rel="icon" href="/favicon.ico" />
          {/* Preconnect to Google Fonts if used */}
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
