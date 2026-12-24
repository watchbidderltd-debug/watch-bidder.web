import { WatchRecognitionService } from './watch-recognition.service';
import { ValuationDto } from './dto/valuation.dto';

const DETAILS: ValuationDto = {
  brand: 'Rolex',
  model: 'Submariner',
  reference: '124060',
  year: '2021',
  condition: 'Good',
  box: true,
  papers: false,
};

function mockReply(content: string) {
  return jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ choices: [{ message: { content } }] }),
  } as Response);
}

describe('WatchRecognitionService.valuate', () => {
  const service = new WatchRecognitionService();

  afterEach(() => jest.restoreAllMocks());

  // The estimate must depend on what the seller told us, not just the photo —
  // that is the point of running it after the condition step.
  it('sends condition, box and papers to the model', async () => {
    const fetchSpy = mockReply('{"aiValuationMin":8000,"aiValuationMax":9500}');

    await service.valuate(DETAILS);

    const body = JSON.parse(
      (fetchSpy.mock.calls[0][1] as RequestInit).body as string,
    ) as { messages: { content: { text: string }[] }[] };
    const prompt = body.messages[0].content[0].text;
    expect(prompt).toContain('"condition":"Good"');
    expect(prompt).toContain('"originalBox":true');
    expect(prompt).toContain('"originalPapers":false');
  });

  it('returns a valid range as whole pounds', async () => {
    mockReply('{"aiValuationMin":8000.4,"aiValuationMax":9500}');

    await expect(service.valuate(DETAILS)).resolves.toEqual({
      aiValuationMin: 8000,
      aiValuationMax: 9500,
    });
  });

  // Every flow shows 0/0 as "couldn't estimate". A garbled or inverted reply
  // must land there rather than show the seller a misleading price.
  it.each([
    ['unparseable reply', 'sorry, no idea'],
    ['zero range', '{"aiValuationMin":0,"aiValuationMax":0}'],
    ['inverted range', '{"aiValuationMin":9000,"aiValuationMax":5000}'],
    ['negative value', '{"aiValuationMin":-1,"aiValuationMax":5000}'],
    ['non-numeric', '{"aiValuationMin":"a lot","aiValuationMax":5000}'],
  ])('falls back to 0/0 on %s', async (_label, reply) => {
    mockReply(reply);

    await expect(service.valuate(DETAILS)).resolves.toEqual({
      aiValuationMin: 0,
      aiValuationMax: 0,
    });
  });
});
