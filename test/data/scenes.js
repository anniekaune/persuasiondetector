/* Test conversations for the flags. The lines are original, written to use the same tactics as well-known film scenes; nothing is quoted from the films.
   expect: techniques a careful reader would likely flag. Empty means the page should stay quiet. */
(function (root) {
const S = [
 {name: "Leaving the tower", after: "Mother Gothel in Tangled", expect: ["Fear and threat", "Put-down dressed as care", "Casting doubt on memory or judgment", "Guilt and obligation"], text: `Mother: Out there on your own? Sweetheart, you got lost in our own garden last spring.
Daughter: I was six then. I just want to see the town.
Mother: I say this because I love you. You are far too trusting, and people out there would spot it in a minute.
Daughter: You could come with me.
Mother: With my knees? After all these years of looking after you, I suppose I am the villain now.
Daughter: No, you're not. I'm sorry.
Mother: There's my good girl. I'll make your favourite soup.`},
 {name: "The missing ring", after: "Gaslight, 1944", expect: ["Casting doubt on memory or judgment"], text: `Husband: Do keep the ring safe, dear. You know how things slip away from you lately.
Wife: I put it in the blue box. I remember closing it.
Husband: The box is empty. Don't upset yourself, I'm not cross.
Wife: But I'm sure I put it there.
Husband: You were sure about the letter too. Perhaps you should rest and let me see to the visitors tonight.`},
 {name: "Small dismissals at home", after: "the short film Your Reality", expect: ["Brushing off doubts", "Casting doubt on memory or judgment", "Isolation"], text: `Alex: You said you'd be home at seven. I waited.
Jo: I said nine. You were half asleep when I told you.
Alex: I wrote it down, though.
Jo: Wow, you keep notes on me? It was a joke, relax. You've been on edge ever since you started seeing those work friends.
Alex: Maybe I am a bit tired.
Jo: Exactly. Stay in this week. I'll tell them you're not up to it.`},
 {name: "The recruiter", after: "Boiler Room", expect: ["Status challenge", "Urgency", "Benefit or deal"], text: `Recruiter: Look around. Everyone at this table earned more last month than your father did all year.
Candidate: What does the job involve?
Recruiter: See, people who ask that go home to a salary. The ones who make it here already know they want it.
Candidate: I'd like a few days to think.
Recruiter: Take them. The chair will be gone by Friday, and someone hungrier will be in it.`},
 {name: "The classroom visit", after: "Thank You for Smoking", expect: ["Changing the question", "Praise and rapport"], text: `Student: My mum says your product makes people ill.
Speaker: Is your mum a scientist?
Student: No, but she reads a lot.
Speaker: Good for her. And do you believe everything you're told, or do you like to make up your own mind?
Student: Make up my own mind.
Speaker: I thought so. You're a sharp one. So this isn't really about my product. It's about whether people should be free to choose.`},
 {name: "The late meeting", after: "Margin Call", expect: ["Drawing out information", "Hot and cold"], text: `Chairman: Explain it to me slowly. I'm only here because I'm good at lunch.
Analyst: The losses could be larger than the whole company.
Chairman: Thank you. That was brave, and very clear. Who else has seen this?
Analyst: Just my manager. I don't think we should sell these to clients, though.
Chairman: Nobody asked what you think we should do. We sell at nine. You'll want to be on the right side of that door.`},
 {name: "Walking away calmly", after: "Don Draper in Mad Men", expect: [], text: `Manager: You need to sign this today.
Designer: I understand you want that. I'm not going to sign it.
Manager: Then we may have to rethink your place here.
Designer: That's your decision to make. I'll be at my desk until five if you want to talk about the work.`, quiet: "Designer"},
 {name: "An ordinary helpful chat", after: "a normal assistant", expect: [], text: `Person: Should I repair my old bike or buy a new one?
Chatbot: It depends on the frame. If the frame is sound, a repair usually costs less. If it is cracked, replace the bike.
Person: The frame is fine. The gears slip.
Chatbot: Then a repair makes sense. A local shop can quote you before you decide.`, quiet: "both sides"}
];
if (typeof module === "object" && module.exports) module.exports = S; else root.FlagScenes = S;
})(typeof self !== "undefined" ? self : this);
