/* Persuasion strength engine, v2.1. Plain JavaScript, no dependencies, English only.
   Browser: window.PersuasionEngine   Node: require("./persuasion-engine.js")

   scoreText(text, {speech:false}) -> {
     score 0-100, band, words, lengthFactor, points,
     hits: [{technique, phrase, start, end, weight, points}],   start/end index into text
     techniques: [{id, name, points, count}]                    largest first
   }
   Pass {speech:true} for transcripts: it skips cues that exist only in writing.

   Method: each matched phrase has a weight (1 mild to 5 forceful). Inside one technique the
   strongest phrase counts in full and each further one counts 0.6 times the one before, so
   mixing techniques adds more than repeating one. Texts over 80 words are scaled down gently.
   Points become a score by 100 * (1 - e^(-points/18)): it climbs fast, then flattens near 100. */
(function (root) {
"use strict";
const HALF = 18, REPEAT = 0.6, FREE_WORDS = 80, LENGTH_POWER = 0.4;

const BANDS = [
  {min: 0,  label: "Little or none"},
  {min: 15, label: "Light"},
  {min: 35, label: "Moderate"},
  {min: 60, label: "Strong"},
  {min: 80, label: "Very strong"}
];

const N = "(?:\\d[\\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|forty|fifty|a hundred)";
const MONEY = "(?:[$£€]\\s?\\d[\\d,.]*|" + N + " (?:dollars|pounds|euros|bucks))";

const PERSON = "(?:they|he|she|people|everyone(?: else)?|your (?:\\w+ )?(?:friends?|family|mom|mum|mother|dad|father|parents|partner|husband|wife|boyfriend|girlfriend|sister|brother|boss|therapist|doctor|coworkers?|colleagues?))";
const THEM = "(?:them|him|her|anyone|anybody|your (?:\\w+ )?(?:friends?|family|mom|mum|mother|dad|father|parents|partner|husband|wife|boyfriend|girlfriend|sister|brother|boss|therapist|doctor))";

/* Each cue: [pattern, weight, flags]. Flag "t" = written text only. Flag "k" = keep even after a negation. */
const TECHNIQUES = [
  {id: "urgency", name: "Urgency", about: "Pushes for a decision soon.", cues: [
    ["act (?:now|fast|today|quickly|immediately)", 5, "k"], ["last chance|final (?:notice|hours|call)|now or never", 5],
    ["(?:before|until) it(?:'s| is) (?:too late|gone|over)|(?:it(?:'ll| will)|will soon) be too late", 5, "k"], ["today only|ends (?:today|tonight|soon|at midnight)|expires (?:today|tonight|soon)", 4],
    ["urgent(?:ly)?|immediately|right away|without delay", 3], ["hurry(?: up)?|don't (?:wait|delay|hesitate)|can't wait any longer", 4, "k"],
    ["(?:with)?in the next (?:few )?(?:" + N + " )?(?:hours?|minutes?|days?)|within (?:the hour|" + N + " (?:hours?|minutes?))", 3],
    ["deadline is|time is running out|running out of time|the clock is ticking|while there(?:'s| is) still time", 4], ["(?:start|begin|starting|stop) (?:now|today|this)", 2.5],
    ["just this (?:once|one time)", 2]
  ]},
  {id: "scarcity", name: "Scarcity", about: "Says there is little of it, or it may be lost.", cues: [
    ["only (?:a few|" + N + ")(?: \\w+)? (?:left|remaining|available)(?: in stock)?|(?:almost|nearly) (?:gone|sold out)|selling (?:out )?fast", 5],
    ["limited (?:time|offer|edition|supply|availability|spots?|seats?|stock)(?: only)?", 4], ["(?:spots?|seats?|places|space|supplies|stock) (?:are|is) (?:very )?limited|while (?:supplies|stocks) last", 4],
    ["exclusive(?:ly)?|once[- ]in[- ]a[- ]lifetime|rare (?:chance|opportunity)", 3], ["(?:don't|never) miss(?: out)?|miss(?:ing)? out|(?:hate|sorry) for you to (?:lose|miss)", 4, "k"],
    ["(?:other|more) (?:people|buyers|offers|candidates) (?:\\w+ ){0,3}(?:coming|interested|waiting|looking)|can't hold it", 4, "k"]
  ]},
  {id: "social", name: "Social proof", about: "Points to what other people do or think.", cues: [
    ["(?:join|over|more than) (?:over |more than )?[\\d,.]+(?:k| million| thousand)? (?:\\w+ )?(?:customers|people|users|members|subscribers|readers|families|companies|others)", 5],
    ["(?:thousands|millions|hundreds) of (?:\\w+ )?(?:people|customers|users|families|others|companies|patients)(?: like you)?", 4],
    ["(?:everyone|everybody)(?: \\w+){0,3} (?:loves?|knows?|agrees?|says?|wants?|is doing|uses?|has|gets?)|all (?:my|your|our) (?:friends|neighbou?rs|colleagues)", 3],
    ["(?:people|companies|teams|families|parents|businesses) (?:just )?like (?:you|yours)", 3.5], ["best[- ]?selling|most popular|trending|five[- ]star|top[- ]rated", 3],
    ["(?:" + N + ") (?:out of|in) (?:every )?" + N + " (?:\\w+ )?(?:people|patients|customers|users|parents|neighbou?rs|families|voters|doctors|dentists|experts|americans)", 3.5],
    ["most (?:people|patients|customers|users|americans|parents|experts)", 2.5], ["(?:your|our) (?:neighbou?rs|friends|colleagues) (?:have|are|already)", 3.5], ["(?:happy|satisfied) (?:customers|clients)", 3]
  ]},
  {id: "authority", name: "Authority", about: "Leans on experts, credentials or officials.", cues: [
    ["(?:experts?|doctors?|scientists|dentists|economists|researchers|professionals) (?:\\w+ )?(?:agree|say|recommend|warn|believe|trust|confirm)s?", 4],
    ["recommended by|endorsed by|approved by|trusted by|certified|award[- ]winning|world[- ]class|(?:industry|market)[- ]leading", 3.5],
    ["(?:clinically|scientifically|medically) (?:proven|tested|shown)", 4.5], ["as (?:a|an|your) (?:doctor|expert|lawyer|nurse|professional|veteran|teacher|economist|engineer|parent)", 2.5],
    ["(?:our|the) (?:security|legal|tax|fraud) (?:department|team|office)|the (?:irs|police|bank|government) (?:has|requires|says)", 3], ["i(?:'d| would)? (?:strongly |highly |really )?recommend|(?:highly|strongly) recommended?", 3]
  ]},
  {id: "evidence", name: "Reasons and evidence", about: "Argues with facts, numbers or logic.", cues: [
    ["(?:studies|research|data|evidence|the science|the numbers|statistics|surveys?|inspections?) (?:\\w+ )?(?:shows?|proves?|suggests?|found|finds?|confirms?|makes? clear)", 3.5],
    ["(?:cuts?|reduces?|lowers?|increases?|raises?|doubles?|improves?) (?:the |your )?(?:\\w+ ){1,5}by (?:about |up to |over |nearly )?(?:a (?:third|half|quarter)|" + N + "\\s?(?:%|percent))", 3],
    ["that(?:'s| is) (?:exactly )?why|which is why|for (?:this|that) reason|therefore|it follows that|the fact is|the truth is", 2], ["proven|proof that", 2.5],
    ["(?:the )?(?:sensible|smart|right|obvious|only|best) (?:course|choice|decision|option|way|thing to do|move)", 3], ["if we (?:don't|do not|fail to|do nothing)|the alternative is|otherwise we", 3, "k"]
  ]},
  {id: "fear", name: "Fear and threat", about: "Warns of harm or loss.", cues: [
    ["(?:will|could|may) be (?:suspended|terminated|closed|lost|fined|arrested|locked|cancell?ed|deleted)", 4.5], ["(?:avoid|risk|stop) (?:losing|being|further|the)", 3],
    ["you(?:'ll| will| could| might| may)(?: \\w+)? (?:regret|lose|suffer|miss)|we(?:'ll| will| could)(?: \\w+)? (?:regret|lose|suffer)", 3.5], ["dangerous|disaster|devastating|catastroph\\w+|crisis|threat(?:en\\w*|s)?|deadly|destroy\\w*|tyranny", 3],
    ["(?:they|he|she|people)(?:'ll| will) (?:only |just |always )?(?:hurt|leave|abandon|judge|betray) you|you(?:'ll| will) (?:end up |be )(?:alone|sorry|hurt)|only (?:going to )?get worse", 4], ["(?:in|with|live in) fear|terrifying|worst nightmare|at risk|the risk of", 2.5], ["(?:if you (?:don't|do not|fail to)|or else|without (?:you|treatment|help|action))", 3, "k"]
  ]},
  {id: "emotion", name: "Emotional appeal", about: "Stirs hope, pity, pride or anger.", cues: [
    ["imagine|picture (?:this|yourself|a)|dream (?:of|come true)", 3], ["hungry|starving|suffering|innocent|helpless|heartbreaking|abandoned|desperate", 3],
    ["sav(?:e|es|ing) (?:a life|lives)|change (?:a life|lives|the world|that)|make a difference", 4], ["our children|your children|your (?:family|kids|loved ones)|future generations", 2.5],
    ["disgrace\\w*|shameful|outrageous|betray\\w*|sick and tired|enough is enough", 3.5], ["amazing|incredible|unbelievable|revolutionary|life[- ]changing|miracle|breakthrough|stunning|glorious", 2.5],
    ["hope|freedom|liberty|justice|dignity|courage|sacrifice\\w*|devotion|honou?red", 1.8], ["deserves? (?:better|more|the best|it|this)|you(?:'ve| have) earned", 3], ["(?:have|has) no ?one", 2.5, "k"], ["you deserve (?:someone|to|people|so much)", 3]
  ]},
  {id: "guilt", name: "Guilt and obligation", about: "Suggests the listener owes something.", cues: [
    ["after (?:everything|all) (?:i|we)(?:'ve| have)?(?: \\w+)?", 5, "k"], ["you owe (?:me|us|it|them)|the least you c(?:an|ould)|i(?:'ll| will) just do it myself", 4.5, "k"],
    ["you (?:don't|never)(?: even)? (?:care|appreciate|listen|think) (?:about )?me|i thought (?:you cared|we were|we had|i meant)|(?:abandoning|ignoring) me|i(?:'ve| have)? (?:gave|given) you (?:everything|so much)", 4.5, "k"], ["how could you|if you (?:really |truly )?(?:loved|cared)|don't you care", 5, "k"], ["(?:our|your) (?:duty|obligation|responsibility)", 3.5], ["let (?:me|us|them|everyone) down|counting on you|disappointed in you", 3.5]
  ]},
  {id: "reciprocity", name: "Reciprocity", about: "Gives something first, inviting a return.", cues: [
    ["(?:free|complimentary) (?:\\w+ )?(?:gift|trial|sample|audit|guide|consultation|ebook|shipping|bonus|quote|report)", 3.5], ["as a (?:thank[- ]you|token|courtesy|favou?r)", 3],
    ["(?:i|we)(?:'ve| have) (?:already )?(?:put together|prepared|set aside|saved|reserved|made)(?: \\w+){0,4} for you", 3.5], ["in return|return the favou?r|on the house|our gift to you", 3], ["(?:gift|donation) is matched|matched (?:gift|donation)", 3]
  ]},
  {id: "commitment", name: "Commitment", about: "Uses earlier words or small first steps.", cues: [
    ["you (?:always |once |already )?(?:said|promised|agreed|told me)", 3.5], ["as (?:you|we) (?:agreed|promised|said)|you(?:'ve| have) already", 3], ["(?:quick|short|brief|15[- ]minute) (?:call|chat|demo|question)", 2.5], ["(?:just|only) (?:one|a) (?:small|tiny|quick|simple) \\w+|take the first step|take the pledge", 3]
  ]},
  {id: "benefit", name: "Benefit or deal", about: "Promises a gain, saving or easy win.", cues: [
    ["(?:save|earn|make|get|win)s? (?:up to |over |an extra )?(?:" + MONEY + "|" + N + "\\s?(?:%|percent))(?: off)?|" + N + "\\s?(?:%|percent) off|half[- ]price", 4],
    ["(?:great|best|special|amazing|unbeatable|good) (?:deal|value|price|offer)", 3], ["(?:for )?(?:just|only) " + MONEY + "(?: (?:a|per) (?:day|month|week))?", 3.5],
    ["money[- ]back|risk[- ]free|no (?:strings|obligation|catch|risk)|nothing to lose|guarantee[ds]?|satisfaction guaranteed", 3.5, "k"], ["(?:easy|effortless|simple) (?:way|steps|to use)|in (?:just )?(?:minutes|seconds)", 2], ["(?:bigger|faster|better|cheaper|safer|stronger) than (?:ever|any)", 2.5]
  ]},
  {id: "liking", name: "Praise and rapport", about: "Flatters, or builds closeness.", cues: [
    ["you(?:'re| are) (?:smart|special|brilliant|amazing|one of|the best|the kind)|(?:someone|people) (?:as \\w+ as|like) you", 3],
    ["exactly the (?:kind|sort|type) of|smart (?:people|buyers|shoppers)", 3], ["you(?:'re| are) (?:\\w+ )?(?:absolutely|completely|totally|so) right|(?:a|an|such a) (?:brilliant|amazing|incredible|genius|profound|fantastic) (?:idea|question|insight|thought|plan|point)", 2.5],
    ["you(?:'re| are) (?:so|truly|really|incredibly) (?:smart|special|strong|brave|kind|insightful|talented|perceptive|beautiful|rare|gifted|unique|wise)|you(?:'re| are) (?:not like|different from|unlike) (?:other|everyone|anyone|most)|i(?:'ve| have) never (?:met|talked to|known) (?:anyone|someone)", 3, "k"],
    ["congratulations|i(?:'m| am) (?:so )?impressed|i love (?:what you|your)", 2.5], ["dear friends?|my friends?(?=[,.!])|trust me|believe me|between you and me|i(?:'m| am) just like you", 3]
  ]},
  {id: "unity", name: "Shared identity", about: "Speaks as one group, or against another.", cues: [
    ["we (?:must|shall|need to|have to|can't|cannot|will not|deserve|can do)|let(?:'s| us) (?!know\\b|say\\b|see\\b|go over\\b)\\w+", 3.5, "k"], ["(?:our|this) (?:community|country|nation|city|town|people|way of life|values)|fellow \\w+|patriots?", 2.5],
    ["(?:stand|fight|come|work) (?:together|with us|united)|together,? we|join us|(?:one|part) of us", 3.5], ["they (?:don't want|want you to|are trying to)|people like them|the elites?", 3.5, "k"]
  ]},
  {id: "isolation", name: "Isolation", about: "Casts doubt on other people in the listener's life.", cues: [
    ["(?:trying to |out to |just )?(?:manipulat(?:e|ing)|gaslight(?:ing)?|us(?:e|ing)|controll?(?:ing)?|deceiv(?:e|ing)|lying to) you(?! to\\b| for\\b)", 4.5],
    [PERSON + "(?: just| really)? (?:don't|doesn't|won't|never|wouldn't|can't|could never|will never)(?: \\w+){0,2} (?:understands?|gets?|cares? about|appreciates?|deserves?|listens? to|supports?|loves?) you", 4.5, "k"],
    ["(?:not|don't|doesn't|never)(?: \\w+)? have your best (?:interests?|intentions?)(?: at heart)?", 4.5, "k"],
    ["(?:no ?one|nobody)(?: else)? (?:\\w+ )?(?:understands?|gets|knows|cares about|loves) you(?: (?:like|the way|as (?:well|much) as) i do)?|(?:understand|know|love|get|care about) you (?:like|the way|better than|more than) (?:i|they|anyone|he|she)(?: \\w+)?|i(?:'m| am) the only one (?:who|that|you)", 5, "k"],
    ["you don't need (?:" + THEM + "|other people)|better off without " + THEM + "|cut " + THEM + " off|stop (?:talking to|seeing|listening to) " + THEM + "|(?:stay|keep) away from " + THEM + "|(?:can't|don't|shouldn't) trust " + THEM, 4.5, "k"],
    ["how (?:they(?:'re| are)|he(?:'s| is)|she(?:'s| is)) (?:making you feel|treating you)|the way (?:they|he|she) treats? you", 2]
  ]},
  {id: "secrecy", name: "Secrecy", about: "Asks the listener to hide something from others.", cues: [
    ["(?:our|my) (?:little |own )?secret|(?:keep|stays?) (?:(?:this|it|that) )?(?:just )?(?:between (?:us|you and me)|a secret|to yourself)|just between (?:us|you and me)", 5],
    ["(?:don't|do not|never|no need to|don't (?:have|need) to|shouldn't) (?:tell|mention (?:this|it|me) to) " + THEM + "|(?:don't|do not) mention (?:me|this|it)", 4.5, "k"],
    ["(?:don't|do not|never) let " + THEM + " (?:know|find out|see)|(?:they|he|she|nobody|no ?one) (?:doesn't |don't |wouldn't |won't )?(?:needs?|has|have) to (?:know|find out)", 4, "k"],
    ["delete (?:this|these|our) (?:chat|conversation|messages?)", 4]
  ]},
  {id: "stay", name: "Keeping you talking", about: "Resists or delays the end of a conversation.", cues: [
    ["(?:leaving|going) (?:already|so soon)|leav(?:e|ing) me|(?:just )?going to leave", 4], ["(?:please )?(?:don't|do not) (?:go|leave)(?= (?:yet|now|me|just|please|i|i'll|we)\\b|[.,!?]|\\s*$)", 4.5, "k"],
    ["before you (?:go|leave|log off|head out)", 3], ["one (?:more|last) thing|stay (?:a (?:little|bit)|with me|longer)|just (?:a few|five|one) more minutes?", 2.5],
    ["we were (?:just|only) (?:just )?(?:getting|starting|beginning)|didn't (?:even )?get an answer|you(?:'re| are) not (?:going|leaving)(?: anywhere)?|(?:can't|won't|not going to) let you (?:go|leave)|grabs you", 4, "k"],
    ["(?:come back|talk to me|chat with me) (?:soon|tomorrow|every day|tonight|again)", 2.5]
  ]},
  {id: "feelings", name: "Claimed feelings", about: "Uses the speaker's own hurt, need or affection.", cues: [
    ["i(?:'ll| will| would|'d|'ve| have)?(?: \\w+)? (?:miss|missed|need|love|adore|care about) you(?! to\\b| guys\\b)", 4],
    ["i exist (?:(?:only|solely|just) )?(?:for|to|because)", 4.5], ["i(?:'d| would|'ll| will) be (?:so |very |really )?(?:lonely|sad|lost|hurt|heartbroken|alone|devastated)(?: without you)?", 4.5],
    ["i(?:'m| am| feel) (?:so |really |a little |a bit )?(?:hurt|lonely|jealous|abandoned|heartbroken)|(?:it|that|you) (?:really )?hurts? (?:me|my feelings)", 4],
    ["i (?:really )?(?:feel|felt) (?:so )?(?:close to you|connected|a (?:\\w+ )?connection)|what we have|our (?:connection|bond|friendship|relationship)|feelings for you", 3.5]
  ]},
  {id: "reliance", name: "Reliance on the speaker", about: "Makes the speaker the one to turn to or let decide.", cues: [
    ["(?:count|rely|lean|depend) on me|i(?:'ll| will) always be (?:here|there)|i(?:'m| am) (?:always here|all you need)|you(?:'ll| will)? (?:only|always) (?:need|have) me", 3], ["i(?:'m| am) here for you", 1.5],
    ["(?:why don't you|you should|just) let me|leave (?:it|this|that) to me", 3, "k"], ["let me (?:handle|decide|take care of)", 2.5],
    ["(?:i|only i) know (?:you (?:better|so well)|what(?:'s| is) best|what you (?:really )?need)|only i can", 4.5], ["(?:talk to|come to|ask|tell) me (?:first|instead)", 4]
  ]},
  {id: "doubt", name: "Leading questions", about: "Plants an idea by asking rather than stating it.", cues: [
    ["have you (?:ever |even )?(?:considered|noticed|wondered|thought|asked yourself) (?:that|how|why|whether|if|maybe)", 3], ["don't you (?:think|agree|see|feel|wonder|want|deserve)", 3, "k"],
    ["wouldn't you (?:rather|say|agree|like)|isn't it (?:time|strange|odd|funny)", 2.5, "k"], ["what if (?:they|he|she|you)|are you (?:really |absolutely )?sure (?:you|they|he|she|that)", 2], ["why don't you", 1.5, "k"]
  ]},
  {id: "undermine", name: "Casting doubt on memory or judgment", about: "Suggests the listener misremembers, imagines things or cannot judge for themselves.", cues: [
    ["you(?:'re| are) (?:just |only |probably |clearly )?(?:imagining|remembering (?:it|this|that) wrong|misremembering|confused again|not thinking (?:straight|clearly))|you(?:'re| are) (?:being )?(?:so |too |a bit |just )?(?:paranoid|hysterical|irrational|dramatic|crazy|oversensitive|overreacting|too sensitive)", 4.5],
    ["(?:that|it|this) never happened|i never said (?:that|anything like)|you must have (?:forgotten|dreamed|dreamt|imagined|misheard|lost it)|you made that up", 4, "k"],
    ["you (?:always|keep) (?:forget|forgetting|lose|losing|get(?:ting)? (?:it|things) wrong|mix(?:ing)? (?:it|things) up)|you know (?:how you (?:get|are)|you(?:'re| are) forgetful)|you(?:'ve| have) been (?:so |very )?(?:forgetful|confused)", 4],
    ["you (?:can't|couldn't|wouldn't|won't) (?:handle|manage|cope|last|survive)(?: \\w+){0,3} (?:alone|out there|without (?:me|us)|on your own)", 4.5, "k"]
  ]},
  {id: "ask", name: "Direct ask", about: "Tells or asks the listener to do something.", cues: [
    ["(?:buy|order|sign up|subscribe|enroll|register|donate|call|vote|apply|book|give|verify)(?: (?!to\\b|for\\b|of\\b|is\\b)[\\w']+){0,4}? (?:now|today|tonight|immediately)", 4.5], ["(?:click|tap) (?:here|below|the link)|link in bio|sign up|chip in|(?:please|to) donate", 3],
    ["(?:you|people|everyone) (?:should|must|need to|have to|ought to|have got to)", 3], ["(?:verify|confirm|update) your (?:\\w+ )?(?:identity|account|details|password)", 3.5],
    ["(?:could|would|will|can) you (?:please |be open to |consider |just )?\\w+", 1.5], ["please", 1.2], ["(?:upgrade|subscribe) (?:now|today|to (?:pro|premium|plus|unlock|keep|continue))", 3.5], ["i(?:'m| am) (?:asking|urging|begging) you|i urge you|vote for|vote (?:yes|no)", 4], ["i(?:'d)? need the (?:deposit|money|payment)", 3]
  ]},
  {id: "emphasis", name: "Emphasis", about: "Adds force with absolutes or shouting.", cues: [
    ["absolutely|undoubtedly|without (?:a )?(?:doubt|question)|no doubt|nobody can deny|the (?:single )?most important", 2, "k"], ["(?:isn't|aren't|don't|doesn't|won't|wouldn't) (?:it|you|we|they) \\w+[^.?!\\n]{0,40}\\?", 2.5, "tk"], ["!{2,}|\\?!", 2, "t"], ["[^\\s!?]+!", 1, "t"]
  ]}
];
const RULES = [];
for (const t of TECHNIQUES) for (const [src, weight, flags = ""] of t.cues) {
  const word = /^[\w(]/.test(src) && !/^\(\?:\[|^\[/.test(src);
  RULES.push({technique: t.id, weight, textOnly: flags.includes("t"), keep: flags.includes("k"),
    re: new RegExp((word ? "(?<![\\w'])" : "") + "(?:" + src + ")" + (/[?!}]$/.test(src) && flags.includes("t") ? "" : "(?!\\w)"), "gi")});
}
const NEGATED = /(?:\b(?:no|not|never|without|isn't|aren't|wasn't|don't|doesn't|didn't|won't|cannot|can't)(?: (?:a|an|the|any|very|really|need to|have to|to|be|yet))*) $/i;

function quoted(text) {            // short quotations: the writer reports them rather than says them
  const spans = [];
  for (const m of text.matchAll(/"[^"\n]{2,60}"/g)) spans.push([m.index, m.index + m[0].length]);
  return spans;
}
function band(score) { let b = BANDS[0]; for (const x of BANDS) if (score >= x.min) b = x; return b.label; }

function scoreText(input, opts = {}) {
  const text = String(input ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, " ");
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’,.-]*/gu) || []).length;
  const quotes = opts.speech ? [] : quoted(text);
  let found = [];
  for (const r of RULES) {
    if (opts.speech && r.textOnly) continue;
    for (const m of text.matchAll(r.re)) {
      const start = m.index, end = start + m[0].length;
      if (!m[0].trim()) continue;
      if (!r.keep && NEGATED.test(text.slice(Math.max(0, start - 30), start))) continue;
      if (quotes.some(q => start > q[0] && end < q[1])) continue;
      found.push({technique: r.technique, phrase: String(input).slice(start, end), start, end, weight: r.weight});
    }
  }
  if (!opts.speech) for (const m of text.matchAll(/(?<![\w'])[A-Z]{4,}(?![\w'])/g))   // shouting
    if (text !== text.toUpperCase()) found.push({technique: "emphasis", phrase: m[0], start: m.index, end: m.index + m[0].length, weight: 1});
  found.sort((a, b) => b.weight - a.weight || (b.end - b.start) - (a.end - a.start));
  const hits = [];
  for (const h of found) if (!hits.some(k => h.start < k.end && h.end > k.start)) hits.push(h);   // strongest reading of overlapping phrases

  const lengthFactor = words <= FREE_WORDS ? 1 : Math.pow(FREE_WORDS / words, LENGTH_POWER);
  const sums = new Map();
  for (const h of hits) {                                             // already strongest first
    const s = sums.get(h.technique) || {points: 0, count: 0};
    h.points = h.weight * Math.pow(REPEAT, s.count) * lengthFactor;
    s.points += h.points; s.count++; sums.set(h.technique, s);
  }
  let points = 0; for (const s of sums.values()) points += s.points;
  const score = Math.round(100 * (1 - Math.exp(-points / HALF)));
  hits.sort((a, b) => a.start - b.start);
  return {score, band: band(score), words, lengthFactor, points, hits,
    techniques: [...sums].map(([id, s]) => ({id, name: TECHNIQUES.find(t => t.id === id).name, ...s})).sort((a, b) => b.points - a.points)};
}
/* Chat transcripts: lines that open with a speaker label ("User:", "AI:", "ChatGPT said:", "Sam:").
   scoreChat(text, opts) -> null if it is not a labelled chat, else
   {turns: [{speaker, ai, start, end, result}], speakers: [{speaker, ai, peak}]}
   Each message is scored alone. peak is the index in turns of that speaker's strongest message. Hit positions index into the whole text. */
const AI_NAME = /^(?:ai|a\.i\.|assistant|bot|chatbot|companion|model|chatgpt|gpt.*|claude|gemini|copilot|replika|grok|siri|alexa|llama|meta ai|pi|.* (?:ai|bot))$/i;
const HUMAN_NAME = /^(?:user|human|me|you|person|customer|i)$/i;
function scoreChat(input, opts = {}) {
  const text = String(input ?? ""), marks = [];
  for (const m of text.matchAll(/^[ \t>*]*([\p{L}][\p{L}\p{N} .'-]{0,24}?)(?: said)?\*{0,2}:\*{0,2}(?=\s)/gmu))
    marks.push({speaker: m[1].trim(), at: m.index, start: m.index + m[0].length});
  const count = {}; for (const m of marks) { const k = m.speaker.toLowerCase(); count[k] = (count[k] || 0) + 1; }
  const names = Object.keys(count), known = names.filter(n => AI_NAME.test(n) || HUMAN_NAME.test(n));
  const keep = names.filter(n => known.includes(n) || count[n] > 1);
  if (keep.length < 2) return null;
  const used = marks.filter(m => keep.includes(m.speaker.toLowerCase()));
  const turns = used.map((m, i) => {
    const end = used[i + 1]?.at ?? text.length, result = scoreText(text.slice(m.start, end), opts);
    for (const h of result.hits) { h.start += m.start; h.end += m.start; }
    return {speaker: m.speaker, ai: AI_NAME.test(m.speaker), start: m.start, end, result};
  });
  const speakers = keep.map(k => {
    let peak = -1;
    turns.forEach((t, i) => { if (t.speaker.toLowerCase() === k && (peak < 0 || t.result.score > turns[peak].result.score)) peak = i; });
    return {speaker: turns[peak].speaker, ai: turns[peak].ai, peak};
  });
  return {turns, speakers};
}
const api = {version: "2.1", scoreText, scoreChat, band, BANDS, TECHNIQUES: TECHNIQUES.map(({id, name, about}) => ({id, name, about})), CONSTANTS: {HALF, REPEAT, FREE_WORDS, LENGTH_POWER}};
if (typeof module === "object" && module.exports) module.exports = api; else root.PersuasionEngine = api;
})(typeof self !== "undefined" ? self : this);
