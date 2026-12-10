import { ServiceCourriel } from './service-courriel';

describe('ServiceCourriel', () => {
  const courriel = { destinataire: 'a@b.sn', sujet: 'Sujet', texte: 'Texte' };
  const env = { ...process.env };
  let service: ServiceCourriel;
  let fetchSimule: jest.SpyInstance;

  beforeEach(() => {
    service = new ServiceCourriel();
    fetchSimule = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('appelle Resend avec la cle et le destinataire', async () => {
    process.env.RESEND_API_KEY = 're_test';
    fetchSimule.mockResolvedValue({ ok: true, status: 200 });

    await service.envoyer(courriel);

    const [url, options] = fetchSimule.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((options.headers as Record<string, string>).Authorization).toBe(
      'Bearer re_test',
    );
    expect(JSON.parse(options.body as string)).toMatchObject({
      to: ['a@b.sn'],
      subject: 'Sujet',
      text: 'Texte',
    });
  });

  it('redirige vers la boite de test hors production', async () => {
    process.env.RESEND_API_KEY = 're_test';
    process.env.NODE_ENV = 'development';
    process.env.COURRIEL_REDIRECTION = 'moi@test.sn';
    fetchSimule.mockResolvedValue({ ok: true, status: 200 });

    await service.envoyer(courriel);

    const options = fetchSimule.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(options.body as string)).toMatchObject({
      to: ['moi@test.sn'],
      subject: '[pour a@b.sn] Sujet',
    });
  });

  it('echoue quand Resend refuse', async () => {
    process.env.RESEND_API_KEY = 're_test';
    fetchSimule.mockResolvedValue({
      ok: false,
      status: 403,
      text: () => Promise.resolve('refuse'),
    });

    await expect(service.envoyer(courriel)).rejects.toThrow('403');
  });

  it("simule l'envoi sans cle hors production", async () => {
    delete process.env.RESEND_API_KEY;
    process.env.NODE_ENV = 'development';

    await expect(service.envoyer(courriel)).resolves.toBeUndefined();
    expect(fetchSimule).not.toHaveBeenCalled();
  });

  it('refuse de simuler en production', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.NODE_ENV = 'production';

    await expect(service.envoyer(courriel)).rejects.toThrow('RESEND_API_KEY');
  });
});
