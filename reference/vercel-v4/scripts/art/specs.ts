// Art direction for generated characters and personalisation props.

export const CHARACTERS = [
  {
    id: 'amara',
    name: 'Amara',
    description:
      'Amara, a young Nigerian woman in her early twenties with deep brown skin and a warm smile, shoulder-length black box braids with small gold cuffs, wearing a mustard-yellow ankara-print blazer (blue and orange geometric pattern) over a plain white t-shirt, dark blue jeans and clean white sneakers, a small tan leather crossbody bag.',
  },
  {
    id: 'tobi',
    name: 'Tobi',
    description:
      'Tobi, a tall slim Nigerian man in his mid twenties with dark brown skin, a short high-top fade haircut and a neat short beard, wearing a fitted navy-blue senator native outfit (long tunic with subtle embroidery on the chest and matching trousers) and brown leather loafers.',
  },
  {
    id: 'chioma',
    name: 'Chioma',
    description:
      'Chioma, a Nigerian woman in her late twenties with medium brown skin, natural shoulder-length afro hair with a thin headband, wearing a tailored emerald-green blazer and matching trousers over a cream blouse, low black heels, carrying a slim laptop sleeve.',
  },
  {
    id: 'emeka',
    name: 'Emeka',
    description:
      'Emeka, a stocky young Nigerian man around twenty-two with deep brown skin, short twists hair, wearing an oversized grey hoodie with a small green logo, black joggers and chunky white-and-black sneakers, wireless earbuds.',
  },
  {
    id: 'aisha',
    name: 'Aisha',
    description:
      'Aisha, a young Nigerian woman from the north in her early twenties with light brown skin, wearing a soft lilac hijab, a long flowing patterned abaya-style dress in lilac and gold, and simple flat sandals, holding a small notebook.',
  },
  {
    id: 'babatunde',
    name: 'Babatunde',
    description:
      'Babatunde, a broad-shouldered Nigerian man in his late twenties with very dark skin and a clean-shaven head, wearing a crisp white shirt with sleeves rolled up, a slim dark tie, charcoal chinos and brown oxford shoes, a smart watch.',
  },
  {
    id: 'ngozi',
    name: 'Ngozi',
    description:
      'Ngozi, a petite Nigerian woman around twenty with deep brown skin and short curly dyed-auburn hair, wearing a colourful ankara wrap dress in orange, teal and yellow, white sneakers and small hoop earrings.',
  },
  {
    id: 'kelechi',
    name: 'Kelechi',
    description:
      'Kelechi, a young Nigerian man in his early twenties with medium-dark brown skin, a curly top haircut and round glasses, wearing a light-blue denim shirt over a white tee, beige chinos and white canvas sneakers.',
  },
  {
    id: 'funke',
    name: 'Funke',
    description:
      'Funke, a curvy Nigerian woman in her mid twenties with medium brown skin and long sleek black knotless braids tied in a high ponytail, wearing a burnt-orange knit sweater, a black pencil skirt and black block-heel boots.',
  },
  {
    id: 'musa',
    name: 'Musa',
    description:
      'Musa, a lean young Nigerian man from the north around twenty-four with light-medium brown skin, wearing a white kaftan with fine embroidery around the neckline, white trousers, a dark blue embroidered cap (hula) and leather slippers.',
  },
  {
    id: 'zainab',
    name: 'Zainab',
    description:
      'Zainab, a young Nigerian woman in her early twenties with dark brown skin and a neat low bun, wearing a smart black turtleneck, high-waisted wide-leg grey trousers, white sneakers and a tote bag with a geometric print.',
  },
  {
    id: 'david',
    name: 'David',
    description:
      'David, a young Nigerian man around twenty-six with deep brown skin, short waves haircut and a thin moustache, wearing a mustard-yellow polo shirt, dark green cargo trousers and grey running shoes, a lanyard with an ID card.',
  },
];

export type Slot = 'head' | 'face' | 'back';

export const PROPS: { id: string; name: string; slot: Slot; description: string }[] = [
  { id: 'gele', name: 'Gele', slot: 'head', description: 'a tall, elegantly folded Nigerian gele head-tie in emerald green aso-oke fabric with a subtle gold shimmer' },
  { id: 'glasses', name: 'Round glasses', slot: 'face', description: 'a pair of round tortoiseshell eyeglasses with thin light-blue tinted lenses' },
  { id: 'backpack', name: 'Backpack', slot: 'back', description: 'a compact navy-blue canvas laptop backpack with tan leather straps and a small green Nigeria-flag patch' },
];
