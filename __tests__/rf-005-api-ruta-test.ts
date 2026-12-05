import { calcularRuta } from '@/api/rutasegura';

const respuestaJson = (datos: unknown, opciones: { ok?: boolean; status?: number } = {}) => ({
  ok: opciones.ok ?? true,
  status: opciones.status ?? 200,
  text: async () => JSON.stringify(datos),
});

describe('RF-005 calcular ruta segura', () => {
  const fetchOriginal = global.fetch;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'https://ruta.test/';
    global.fetch = jest.fn().mockResolvedValue(respuestaJson({ ok: true }));
  });

  afterAll(() => {
    global.fetch = fetchOriginal;
  });

  it('envía origen, destino y ambas alternativas en una sola petición', async () => {
    await calcularRuta(
      { lat: -8.11, lon: -79.02 },
      { lat: -8.12, lon: -79.03 },
      { hora: 19, fecha: '2026-12-05', turno: 'noche' },
    );

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = jest.mocked(global.fetch).mock.calls[0];
    expect(url).toBe('https://ruta.test/api/ruta');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      origen: { lat: -8.11, lon: -79.02 },
      destino: { lat: -8.12, lon: -79.03 },
      modos: ['segura', 'corta'],
      fecha: '2026-12-05',
      turno: 'noche',
    });
  });

  it('usa la hora local del dispositivo cuando no se indica una hora', async () => {
    const horaLocal = new Date().getHours();
    await calcularRuta({ lat: -8.11, lon: -79.02 }, { lat: -8.12, lon: -79.03 });
    const init = jest.mocked(global.fetch).mock.calls[0][1];
    expect(JSON.parse(String(init?.body)).hora).toBe(horaLocal);
  });

  it('propaga el rechazo de red para que la pantalla muestre un aviso', async () => {
    jest.mocked(global.fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(
      calcularRuta({ lat: -8.11, lon: -79.02 }, { lat: -8.12, lon: -79.03 }),
    ).rejects.toThrow('Failed to fetch');
  });

  it('rechaza respuestas HTTP fallidas y respuestas que no sean JSON', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce(respuestaJson({ error: 'fuera del area' }, { ok: false, status: 400 }) as Response);
    await expect(
      calcularRuta({ lat: -8.11, lon: -79.02 }, { lat: -8.12, lon: -79.03 }),
    ).rejects.toThrow('fuera del area');

    jest.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 502,
      text: async () => '<html>gateway error</html>',
    } as Response);
    await expect(
      calcularRuta({ lat: -8.11, lon: -79.02 }, { lat: -8.12, lon: -79.03 }),
    ).rejects.toThrow('Respuesta no JSON (502)');
  });
});
