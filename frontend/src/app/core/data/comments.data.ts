import { AUTHORS } from './prompt.data';

export interface Comment { id: string; post: number; parent?: string; by: string; text: string; created: number; }

const TEXTS = [
  'Great results, I only changed the theme.', 'Tried it, works really well.', 'This saved me an hour today.',
  'The output is much better when you add an example.', 'Which tool gave you the best result?', 'Saving this one for later.',
  'I added "answer step by step" and it got even better.', 'Does it work in Indonesian too?', 'Clear and easy to adapt, thanks for sharing.',
  'My first try was too generic. Adding the audience fixed it.', 'Used this for a client project and they liked it.', 'Simple but effective.',
  'The structure is what makes it work.', 'I shortened it and the answer was still solid.', 'Bookmarked. My team needs this.', 'Could you make a version for beginners?', 'Worked on the first try.', 'I replaced the brackets with my product name and it was spot on.', 'The tone came out very natural.', 'Nice, I did not think of asking it that way.', 'Added a word limit and it became much tighter.', 'How long did it take you to refine this?', 'This is going into my daily workflow.', 'Ask it for three options, the third is often the best.', 'I compared two tools and both handled it well.', 'Very helpful for my college assignment.', 'The last sentence of the prompt makes a big difference.', 'Please share more like this one.', 'I translated it and the result was still good.', 'Finally something that does not sound like a robot.',
];
const REPLIES = [
  'Thanks, I will try that.', 'Same here, the second run was the best one.', 'Yes, just ask for the language at the end.',
  'Good tip!', 'I mostly use Claude for this one.', 'Can you share what you changed?',
];
const HOUR = 3_600_000;

// komentar simulasi untuk postingan contoh; hasilnya sama setiap kali dibuka
export function sampleComments(post: number, ageDays: number, now: number): Comment[] {
  const list: Comment[] = [];
  const age = Math.max(ageDays * 24, 12) * HOUR;
  const count = 14 + (post * 7) % 17;
  // 'Raka' tidak dipakai: itu akun demo, komentarnya harus benar-benar ditulis user
  const people = AUTHORS.slice(1);
  const pick = (n: number) => people[n % people.length];
  for (let i = 0; i < count; i++) {
    // geser satu setiap putaran supaya urutan nama tidak berulang persis
    const n = post + i + Math.floor(i / people.length);
    const by = pick(n);
    const created = now - Math.round(age * (i + 1) / (count + 1));
    const id = `s${post}-${i}`;
    list.push({ id, post, by, created, text: TEXTS[(post * 7 + i) % TEXTS.length] });
    const replies = i % 3 === 0 ? 1 + (post + i) % 4 : 0;
    for (let r = 0; r < replies; r++) {
      // balasan bergantian antara orang lain dan penulis komentar
      const who = r % 2 ? by : pick(n + r + 3);
      const to = r % 2 ? pick(n + r + 2) : by;
      list.push({ id: `${id}-${r}`, post, parent: id, by: who, created: created + Math.round((now - created) * (r + 1) / (replies + 2)),
        text: `@${to.toLowerCase()} ${REPLIES[(n + r) % REPLIES.length]}` });
    }
  }
  return list;
}
