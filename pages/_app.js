import "@/styles/globals.css";
import { ThemeProvider, CssBaseline } from '@mui/material';
import theme from '../styles/theme';
import { useEffect } from 'react';

export default function App({ Component, pageProps }) {
  useEffect(() => {
    // Initialize scheduler when app loads
    fetch('/api/init-scheduler').catch(err => {
      console.log('Scheduler initialization will happen on first API call');
    });
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Component {...pageProps} />
    </ThemeProvider>
  );
}
