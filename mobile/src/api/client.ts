type HealthResponse = { status: 'ok' };

export async function getHealth(): Promise<HealthResponse> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('Configurez EXPO_PUBLIC_API_URL dans mobile/.env.local.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new Error("L'adresse de l'API est invalide.");
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error("L'adresse de l'API doit utiliser HTTP ou HTTPS.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    } catch {
      throw new Error(
        controller.signal.aborted
          ? "L'API ne répond pas dans le délai de 8 secondes."
          : "API inaccessible. Vérifiez son adresse et la connexion réseau.",
      );
    }
    if (!response.ok) {
      throw new Error(`L'API a répondu avec le code HTTP ${response.status}.`);
    }
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
      throw new Error("La réponse de l'API est inattendue.");
    }
    return { status: 'ok' };
  } finally {
    clearTimeout(timer);
  }
}
