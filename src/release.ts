export const firebaseTestProject = 'buddy-gym-trainer-app';

// Build-time guard only. No credentials from this object enter the browser bundle.
export function checkReleaseEnvironment(
  env: Record<string, string | undefined>,
) {
  const stage = env.VITE_APP_STAGE || 'test';
  if (!['test', 'production'].includes(stage))
    throw new Error('VITE_APP_STAGE muss test oder production sein.');
  if (env.VERCEL_ENV === 'production' && stage !== 'production')
    throw new Error(
      'Produktiver Build gesperrt: kontrollierte Produktionsfreigabe fehlt.',
    );
  if (stage !== 'production') return;
  if (env.VERCEL_ENV !== 'production')
    throw new Error(
      'Produktionsdaten sind in lokalen Builds und Preview gesperrt.',
    );
  const project = env.VITE_FIREBASE_PROJECT_ID;
  if (
    !env.VITE_FIREBASE_API_KEY ||
    !env.VITE_FIREBASE_AUTH_DOMAIN ||
    !env.VITE_FIREBASE_APP_ID ||
    !project ||
    project === firebaseTestProject ||
    project.startsWith('demo-') ||
    env.FIREBASE_ADMIN_PROJECT_ID !== project
  )
    throw new Error(
      'Produktiver Build gesperrt: separates Firebase-Projekt und übereinstimmende Web-/Serverkonfiguration erforderlich.',
    );
}
