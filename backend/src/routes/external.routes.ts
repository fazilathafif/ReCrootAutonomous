import { Router, Request, Response } from 'express';

const router = Router();

const stub = (feature: string, integrations: string[], docs?: string) =>
  (_req: Request, res: Response) => {
    res.status(501).json({
      stub: true,
      feature,
      requiredIntegrations: integrations,
      ...(docs ? { documentation: docs } : {}),
      message: `This feature requires external service integration. Connect ${integrations.join(', ')} to enable it.`,
    });
  };

// Feature 6: Conversational Recruiting
router.post('/whatsapp', stub('Conversational Recruiting', ['twilio', 'meta-whatsapp-business'], 'https://developers.facebook.com/docs/whatsapp'));
router.post('/telegram', stub('Conversational Recruiting', ['telegram-bot-api']));
router.post('/sms', stub('Conversational Recruiting', ['twilio']));

// Feature 12: Global Compliance
router.post('/visa-check', stub('Global Visa Check', ['immigrationdirect', 'fragomen-api']));
router.post('/labor-law', stub('Labor Law Intelligence', ['brightmine', 'xperthr']));
router.post('/eor-quote', stub('Employer of Record Quote', ['deel', 'remote.com'], 'https://www.deel.com/api-docs'));
router.get('/currency-salary', stub('Currency-Adjusted Salary', ['open-exchange-rates'], 'https://openexchangerates.org/api/docs'));

export default router;
