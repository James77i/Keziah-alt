export type BookStatus = 'available' | 'coming-soon';

export interface ChapterBlock {
  type: 'paragraph' | 'break';
  text?: string;
  parts?: Array<{ text: string; style?: 'bold' | 'italic' }>;
}

export interface StaticChapter {
  chapterNumber: number;
  slug: string;
  title: string;
  accessLevel: 'free' | 'premium';
  readingMinutes: number;
  blocks: ChapterBlock[];
}

export interface BookItem {
  slug: 'crimson-trails' | 'broken-hearts' | 'deadly-alliance';
  title: string;
  author: string;
  genres: string[];
  tagline: string;
  cover: string;
  status: BookStatus;
  statusLabel: string;
  summary: string;
  synopsis: string[];
  chapterNote: string;
  usesRemoteChapters?: boolean;
  chapters: StaticChapter[];
  lockedChapterTitle?: string;
}

export interface PoemItem {
  id: string;
  number: string;
  title: string;
  byline: string;
  lines: string;
}

export interface PhotoItem {
  id: string;
  src: string;
  alt: string;
  caption: string;
  album: 'sky' | 'bloom' | 'nature' | 'moments';
}

export interface PhotoAlbum {
  id: 'sky' | 'bloom' | 'nature' | 'moments';
  title: string;
  subtitle: string;
  cover: string;
  count: number;
}

export const BOOKS: BookItem[] = [
  {
    slug: 'crimson-trails',
    title: 'Crimson Trails',
    author: 'M.L.',
    genres: ['Mystery', 'Thriller', 'Suspense'],
    tagline: 'Mind Who You Trust.',
    cover: '/crimson-trails-cover.png',
    status: 'available',
    statusLabel: 'Available to read',
    summary:
      'Enter a world of secrets, uncertainty and hidden truths. Every trail leads somewhere, but not every path reveals what lies ahead.',
    synopsis: [
      'In the glittering high-society circles of Veridian, power is currency, trust is dangerous, and secrets rarely stay buried.',
      "A string of calculated assassinations sends the city's elite into a spiral of fear. Each crime bears the same unsettling signature: the Veridian Thorn.",
      'As suspicion spreads and carefully guarded secrets begin to surface, Dr. Tirian Maxwell finds himself drawn into a web of deception where appearances are rarely what they seem.',
      'With danger closing in and loyalties growing uncertain, the line between truth and betrayal becomes increasingly difficult to recognise.',
      'In Veridian, everyone has something to hide. And some secrets are worth killing for.'
    ],
    chapterNote: 'Chapters 1–3 are free to read. Chapter 4 onward is reserved for premium readers.',
    lockedChapterTitle: 'Chapter 4 onward',
    chapters: [
      {
        chapterNumber: 1,
        slug: 'chapter-1',
        title: 'It Begins',
        accessLevel: 'free',
        readingMinutes: 8,
        blocks: [
          {
            type: 'paragraph',
            text: "The rain in Veridian didn't wash things clean. It merely turned the grime into a liquid shadow that clung to the heels of those in a hurry."
          },
          {
            type: 'paragraph',
            text: 'Inside the office, the air smelled of expensive sandalwood and old books. Dr. Tirian Maxwell sat in his high-backed leather chair, his posture perfect, his expression a masterpiece of professional calm. His hands were folded over a notebook, the image of a man who had spent his life absorbing the pain of others without allowing it to stain him.'
          },
          {
            type: 'paragraph',
            parts: [
              {
                text: 'In the corner, the television was muted, but its flickering blue light pulsed through the dim room. A static image of a twenty-five-year-old girl filled the screen. Bright eyes. A graduation cap. Beneath her face, the headline read: '
              },
              {
                text: 'MISSING STUDENT FOUND DEAD IN CREEK; POLICE SEEK LEADS.',
                style: 'bold'
              }
            ]
          },
          {
            type: 'paragraph',
            text: "Tirian's gaze remained fixed on the man sitting across from him. He didn't look at the news. In fact, he seemed entirely unbothered by the tragedy unfolding just a few feet away."
          },
          {
            type: 'paragraph',
            text: 'Mark Thorne was twenty-two, but he carried himself with the ancient, unearned confidence of a king. He was currently picking an invisible piece of lint from his three-thousand-dollar trousers, his lip curled in a permanent expression of distaste.'
          },
          {
            type: 'paragraph',
            text: 'He looked at the world as if it were a dirty window he was forced to look through.'
          },
          {
            type: 'paragraph',
            text: '"My mother thinks I have \'anger issues\'", Mark said, his voice dripping with the kind of boredom that only comes from extreme wealth. He finally glanced at the muted news report and shrugged. "I think people just have a habit of being in my way. It\'s not my fault they\'re fragile."'
          },
          {
            type: 'paragraph',
            text: 'Tirian leaned back, his chair letting out a soft, compliant groan. He clicked his pen once. The sound was sharp, almost clinical, in the soundproofed room.'
          },
          {
            type: 'paragraph',
            text: '"Fragility is a subjective term, Mark," Tirian said, his voice as smooth as silk. "In this room, we don\'t look at fault. We look at patterns. Tell me about the first time you realised that your actions had... permanent consequences for someone else."'
          },
          {
            type: 'paragraph',
            text: "Mark laughed, a sharp, cold sound that didn't reach his eyes."
          },
          {
            type: 'paragraph',
            text: '"Permanent? You sound like my father\'s lawyers. They\'re always talking about mitigating damage." He shifted in his seat. "I just want to know when I can leave. I have a flight to catch on Friday."'
          },
          {
            type: 'paragraph',
            text: "Tirian smiled. It was a small, reassuring gesture. He opened a fresh page in his notebook. He didn't write a name. He simply drew a small, precise circle, perfect and empty."
          },
          {
            type: 'paragraph',
            text: '"We have plenty of time," Tirian murmured.'
          },
          {
            type: 'paragraph',
            text: '"Let\'s start with the money. You mentioned it feels like a shield. Tell me, Mark... what are you so afraid is going to hit you?"'
          },
          {
            type: 'paragraph',
            text: "Mark didn't answer. He simply stared at the small, empty circle in Tirian's notebook as if trying to find a hidden insult within the ink. Finally, he checked his gold watch and stood."
          },
          {
            type: 'paragraph',
            text: '"Time\'s up, Doctor. I\'ve got dinner at the Shard," Mark said, his voice regaining its oily confidence. "Same time next week? Assuming my mother hasn\'t found a \'better\' way to spend her money."'
          },
          {
            type: 'paragraph',
            text: 'Tirian stood, offering a hand that Mark ignored.'
          },
          {
            type: 'paragraph',
            text: '"Patterns, Mark. They always repeat until they are broken. I\'ll see you next week."'
          },
          {
            type: 'paragraph',
            text: 'Tirian watched him walk out, his footsteps echoing in the hallway. Only when the heavy oak door clicked shut did he allow his smile to fade.'
          },
          {
            type: 'paragraph',
            text: "He walked to the window, watching Mark's silver sports car roar away into the Veridian rain. He looked like a scientist observing a virus under a microscope, completely focused on the structural flaws of his patient's mind."
          },
          {
            type: 'paragraph',
            text: 'The Maxwell penthouse was a sanctuary of soft textures and warm light, a sharp contrast to the cold precision of the office. As Tirian stepped inside, the smell of burnt toast and vanilla greeted him.'
          },
          {
            type: 'paragraph',
            text: "Elara was curled up on the sofa, the glow of her laptop screen illuminating the tired shadows beneath her eyes. She didn't look up when he entered. Her phone was clutched in her hand like a lifeline or a weapon."
          },
          {
            type: 'paragraph',
            text: '"He still hasn\'t replied, Ti," she whispered, her voice cracking.'
          },
          {
            type: 'paragraph',
            text: 'Tirian shed his coat, hanging it up with practised care. He walked over and sat at the edge of the sofa, a warm, protective expression settling over his features.'
          },
          {
            type: 'paragraph',
            text: '"The writer? The one with the \'logical\' mind?"'
          },
          {
            type: 'paragraph',
            text: 'Elara nodded, blinking back tears.'
          },
          {
            type: 'paragraph',
            text: '"I sent him the poem. The one about the void. I thought... I thought he was different. But it\'s been six hours. Am I just invisible?"'
          },
          {
            type: 'paragraph',
            text: 'Tirian reached out, smoothing a strand of hair away from her face. His touch was gentle, his protective instincts instantly flaring at the sight of her distress. Every tear she shed was an unnecessary disruption to the order he kept around her.'
          },
          {
            type: 'paragraph',
            text: '"You are a Maxwell, Elara," he said softly. "You see the essence of things. Most people are only capable of seeing the surface. If he cannot see you, it isn\'t because you are invisible. It\'s because he is blind."'
          },
          {
            type: 'paragraph',
            text: '"It just hurts," she murmured, leaning her head against his shoulder. "To be so open and get nothing back."'
          },
          {
            type: 'paragraph',
            text: "Tirian held her, his gaze drifting to the window, where the city lights of Veridian twinkled like cold diamonds. The clinical detachment of his day job melted away into pure, familial defence. He didn't know the name of the man who was making his sister cry yet, but he knew one thing for certain."
          },
          {
            type: 'paragraph',
            text: 'He was going to find out. And once he did, he would use his understanding of human nature to show this man exactly what it felt like to be dismissed.'
          },
          {
            type: 'paragraph',
            text: '"Go to sleep, Elara," he whispered. "The world will look different in the morning. I\'ll take care of everything."'
          },
          {
            type: 'paragraph',
            parts: [
              {
                text: "He stayed there long after she fell asleep, her head still resting on his shoulder. Her phone lay on the coffee table, the screen still open to the unsent draft of a poem she'd titled "
              },
              { text: 'The Glass House', style: 'italic' },
              {
                text: '. It was about the fear of being seen too clearly and then being shattered by the view.'
              }
            ]
          },
          {
            type: 'paragraph',
            text: "Tirian reached out and picked up the device. He didn't read her private thoughts to be intrusive; he read them to understand the shape of her pain. As his eyes skimmed the lines, his jaw tightened."
          },
          {
            type: 'paragraph',
            text: 'He wasn\'t a man who believed in letting things go. He believed in structural balance. If someone had tipped the scales against his sister, it was his job as her older brother to correct them.'
          },
          {
            type: 'paragraph',
            text: "He wouldn't hurt this boy. But he would find him. He would sit him down, man to man, and explain exactly what happened to people who treated a Maxwell like a temporary distraction. Tirian was a master of words, after all. He knew how to break a person's psychological defences without ever raising his voice."
          },
          {
            type: 'paragraph',
            text: 'He set the phone back down, his analytical mind already beginning to map out a profile of the man who had caused this.'
          },
          {
            type: 'paragraph',
            text: "He couldn't bear seeing his sister hurt."
          },
          {
            type: 'paragraph',
            text: "Because while the world saw Dr. Tirian Maxwell as a healer, his sister was the only one who knew him as her shield. And a shield's only purpose was to take the hits so the person behind it didn't have to."
          }
        ]
      },
      {
        chapterNumber: 2,
        slug: 'chapter-2',
        title: 'The Veridian Thorn',
        accessLevel: 'free',
        readingMinutes: 8,
        blocks: [
          {
            type: 'paragraph',
            text: "The morning air in the Maxwell penthouse was thin and carried the faint scent of expensive, sterile ozone. Tirian moved through the kitchen with an almost unnerving silence. He didn't simply pour tea; he monitored the steeping time with a stopwatch, his eyes fixed on the swirling amber leaves as though they held the secrets of a patient's psyche."
          },
          {
            type: 'paragraph',
            text: '"You\'re doing it again," Elara\'s voice cracked through the quiet. She slumped into a chair, her silk robe trailing behind her. "The staring. It\'s just tea, Tirian."'
          },
          {
            type: 'paragraph',
            text: '"Precision is never \'just\' anything, Elara," Tirian replied, his voice a smooth, low-frequency hum. He placed the cup before her.'
          },
          {
            type: 'paragraph',
            text: '"How is your head? You stayed up late reading the local tabloids again."'
          },
          {
            type: 'paragraph',
            text: '"I was looking at the guest list for the Thorne gala," she sighed, rubbing her temples. "I have my own date tonight at L\'Eclat. High-class, high-stakes, and likely high-boredom. I\'m already exhausted just thinking about the \'mask\' I have to wear."'
          },
          {
            type: 'paragraph',
            text: 'Tirian tilted his head, his expression perfectly neutral. "Then wear a comfortable one. One that doesn\'t slip."'
          },
          { type: 'break' },
          {
            type: 'paragraph',
            text: "Hours later, the sterile morning had dissolved into the velvet shadows of the evening. At L'Eclat, a symphony of clinking silver and whispered betrayals filled the room. Across from Elara, a man named Julian, an investor with more money than personality, was deep into a monologue about his influence in the Sink."
          },
          {
            type: 'paragraph',
            text: '"And so I told him, if the shipment isn\'t in Eldoria by tomorrow, the contract is void," Julian laughed, his eyes searching Elara\'s face for admiration.'
          },
          {
            type: 'paragraph',
            text: 'Elara rested her chin on her hand, her eyes glazed with a carefully maintained expression of simulated interest.'
          },
          {
            type: 'paragraph',
            text: '"Fascinating, Julian. Truly. But I\'m afraid my system is hitting a wall."'
          },
          {
            type: 'paragraph',
            text: '"Already?" Julian pouted. "The night is young."'
          },
          {
            type: 'paragraph',
            text: '"Actually," Elara said, her voice dropping into a tired, final tone, "I haven\'t rested since 5:00 AM. The stress of the week is catching up with me. It\'s obvious I\'m not going to be the company you deserve tonight."'
          },
          {
            type: 'paragraph',
            text: 'She stood, her movement sharp and deliberate.'
          },
          {
            type: 'paragraph',
            text: '"I think it\'s best if I head home."'
          },
          {
            type: 'paragraph',
            text: 'As Elara stepped out into the cool night air, the world of the elite was reaching its peak at the Thorne gala, miles away.'
          },
          { type: 'break' },
          {
            type: 'paragraph',
            text: 'Mark Thorne, flushed with wine and power, eventually excused himself to the executive restroom. It was a vault of white marble and silence. He stood before the mirror, adjusting his silk tie and admiring the mask of a powerful man.'
          },
          {
            type: 'paragraph',
            text: "He didn't hear the door. He didn't hear a footstep."
          },
          {
            type: 'paragraph',
            text: "In the mirror's reflection, a shadow detached itself from the corner. Arin appeared like a glitch in the light. Before Mark could react, the assassin had him trapped. Arin was a ghost of pure efficiency. He said nothing, carrying out his task with chilling precision. Mark's eyes widened as he caught sight of the cold gaze behind him in the mirror."
          },
          {
            type: 'paragraph',
            text: "When Mark was no longer moving, Arin lowered him to the marble floor. He reached into his pocket and retrieved a single, sharp Veridian Thorn. With the steady hand of a master, he placed it at the base of Mark's throat, then carefully arranged two blood-red petals around it. A crimson signature against pale skin."
          },
          {
            type: 'paragraph',
            text: 'Moments later, Arin had vanished into the shadows of the Sink.'
          },
          {
            type: 'paragraph',
            text: "The city awoke to the chaos of the discovery, but inside Tirian's office, the air remained filtered and calm. Tirian sat in his high-backed velvet chair, a leather-bound notebook resting on his knee. Opposite him sat Raphael, looking uncharacteristically tense."
          },
          {
            type: 'paragraph',
            text: '"You seem preoccupied today, Raphael," Tirian said, his voice a stabilising frequency. "The gala took a lot out of everyone, it seems."'
          },
          {
            type: 'paragraph',
            text: 'Raphael gripped the armrests. "Mark was an idiot, Dr. Tirian. But he was a visible idiot. Now, the city is looking for someone to blame for the \'Veridian Thorn\'..."'
          },
          {
            type: 'paragraph',
            text: 'A sharp pounding on the office door cut him off. Officer Vance and his partner pushed their way into the room.'
          },
          {
            type: 'paragraph',
            text: '"Raphael. We knew we\'d find you here," Officer Vance sneered. "Therapy is for people with a conscience. You\'re just looking for an alibi."'
          },
          {
            type: 'paragraph',
            text: 'Tirian stood slowly. "Officer Vance, this is a private session. My patient is entitled to confidentiality."'
          },
          {
            type: 'paragraph',
            text: '"He\'s entitled to a lawyer, Maxwell," Officer Vance countered. "Witnesses saw you arguing with Thorne at the gala. Then you vanish, and ten minutes later, Thorne is found with a thorn at his throat. It\'s a bit too \'artistic\' for a coincidence, don\'t you think?"'
          },
          {
            type: 'paragraph',
            text: 'Raphael let out a cold laugh. "See what I mean? They think I\'m a poet now."'
          },
          {
            type: 'paragraph',
            text: 'Tirian watched the exchange with clinical detachment, his mind evaluating the erratic behaviour of the police. They were aggressively chasing a ghost, completely blind to the true nature of the phantom assassin operating in their city.'
          },
          {
            type: 'paragraph',
            text: '"Gentlemen," Tirian interrupted, his tone firm. "If you must question my patient, do it at the station."'
          },
          {
            type: 'paragraph',
            text: 'Officer Vance glared at Tirian, then at Raphael.'
          },
          {
            type: 'paragraph',
            text: '"Fine. Let\'s go, Raphael. We have a lot more to discuss regarding that \'Veridian\' signature."'
          },
          {
            type: 'paragraph',
            text: 'As they led Raphael out, he paused at the door, glancing back at Tirian with a smirk.'
          },
          {
            type: 'paragraph',
            text: '"Sorry for the interruption, Doc. I\'ll make sure to double the fee for the \'stress\' of this session."'
          },
          {
            type: 'paragraph',
            text: 'Tirian waited until the door clicked shut. He sat back down, stared out of the window for some time, then picked up his pen and drew a circle.'
          }
        ]
      },
      {
        chapterNumber: 3,
        slug: 'chapter-3',
        title: 'The Broken Rhythm',
        accessLevel: 'free',
        readingMinutes: 9,
        blocks: [
          {
            type: 'paragraph',
            text: "The interrogation room at the precinct was the antithesis of Tirian's office. Here, the air was heavy with the smell of cheap coffee, stale sweat, and the sharp, metallic tang of fear. Under the harsh, buzzing fluorescent lights, Raphael's usual composure was beginning to fray, though he concealed it behind a jagged smile."
          },
          {
            type: 'paragraph',
            text: '"A poem, Raphael? Really?" Officer Vance slammed a folder onto the table, leaning in so close that Raphael could smell the mints masking his tobacco breath. "You argue with Mark Thorne in plain sight of fifty people, he turns up dead with a theatrical signature, and you expect us to believe you were just practising your \'artistic expression\'?"'
          },
          {
            type: 'paragraph',
            text: '"I am a patron of the arts, Officer Vance, not a butcher," Raphael sneered, though his fingers twitched against the cold metal of the table. "Thorne was a boorish pragmatist. Killing him would imply I found him interesting enough to erase."'
          },
          {
            type: 'paragraph',
            text: 'Officer Vance let out a harsh, humourless laugh. "Save the philosophical grandstanding for your therapist. Speaking of Maxwell, he can\'t shield you here. We found the monowire filament in the alleyway behind the gala. The exact gauge used in Thorne\'s murder. And your alibi for that specific ten-minute window is a ghost."'
          },
          {
            type: 'paragraph',
            text: 'Raphael leaned back, his eyes narrowing. "The city is full of ghosts, Officer Vance. You\'re just too blind to see the ones pulling the strings."'
          },
          {
            type: 'paragraph',
            text: "Outside the precinct, the shadow known as Arin remained entirely at large, a phantom walking the Sink while the police built a flawless cage around the wrong man. The execution of Mark Thorne had been meticulous, and whoever Arin truly was, he had left behind a narrative that the police were blindly following, completely unaware of the real threat lurking in the city's corners."
          },
          { type: 'break' },
          {
            type: 'paragraph',
            text: 'The atmosphere in the Maxwell penthouse was suffocatingly quiet when Tirian returned. He hung his coat with measured precision, smoothing out a microscopic wrinkle on the lapel before turning towards the living area.'
          },
          {
            type: 'paragraph',
            text: "Elara was there, but she wasn't slumped in exhaustion as she had been the night before. She was glowing, her cheeks flushed with an energy Tirian hadn't seen in months. A single sheet of elegant paper lay on the glass coffee table beside her glowing phone."
          },
          {
            type: 'paragraph',
            text: '"You look... altered," Tirian observed, his voice maintaining its characteristic low-frequency hum. He sat opposite her, his posture perfectly erect.'
          },
          {
            type: 'paragraph',
            text: '"He replied, Tirian," Elara said, a breathless laugh escaping her lips. "The man I wrote the poem for. The one who left me on read for three agonising weeks. He finally reached out. He asked me out on a date tonight."'
          },
          {
            type: 'paragraph',
            text: "Tirian's hand paused, hovering an inch above his knee before settling down. A rare, complicated knot tightened in his chest. It wasn't jealousy in the conventional human sense. Tirian viewed emotions as clinical data, but this was a profound, jarring dissonance."
          },
          {
            type: 'paragraph',
            text: '"A sudden shift in behaviour usually indicates a change in external variables," Tirian said smoothly, masking a sharp spike of analytical concern running through his mind. "A man who ignores a gesture of vulnerability for weeks, only to abruptly capitalise on it, is driven by utility, not affection. Who is he, Elara?"'
          },
          {
            type: 'paragraph',
            text: "Elara smiled, picking up her phone and staring at the screen with an expression that made Tirian's internal pulse quicken with protective curiosity."
          },
          {
            type: 'paragraph',
            text: '"You probably know him, actually. Or at least, you\'ve crossed paths. His name is Officer Vance."'
          },
          {
            type: 'paragraph',
            text: 'The sterile air in the penthouse suddenly felt heavy, like the atmosphere before a lightning strike.'
          },
          {
            type: 'paragraph',
            text: "Officer Vance. The bulldog detective currently trying to pin Arin's masterpiece on Raphael. The man who had barged into Tirian's office hours earlier, demanding answers."
          },
          {
            type: 'paragraph',
            text: '"An interesting choice," Tirian murmured, his expression a flawless mask of mild, sibling-like concern. "Men of the law tend to have very rigid, volatile psychological profiles. Are you certain you want to invite that kind of chaos into your space?"'
          },
          {
            type: 'paragraph',
            text: '"Chaos is exactly what I need right now," Elara said, standing up to prepare for the evening, completely missing the dark, analytical depth in her brother\'s eyes. "A little danger keeps the system alive, right?"'
          },
          {
            type: 'paragraph',
            text: "As she left the room, Tirian remained completely still. Officer Vance was stepping directly into their family's orbit, bringing the volatile tension of the Thorne murder investigation straight to their doorstep."
          },
          { type: 'break' },
          {
            type: 'paragraph',
            text: 'An hour later, Tirian stood in the lobby of the central precinct. He was the picture of professional concern, a distinguished therapist checking on the welfare of a high-profile client.'
          },
          {
            type: 'paragraph',
            text: 'When Officer Vance walked out of the interrogation room, loosening his tie, he stopped dead in his tracks upon seeing Tirian.'
          },
          {
            type: 'paragraph',
            text: '"Maxwell," Officer Vance grunted, crossing his arms. "If you\'re here to post bail for your boy, save your breath. He\'s staying the night."'
          },
          {
            type: 'paragraph',
            text: '"I am not here as legal counsel, Officer Vance," Tirian replied, stepping forward with a calm, stabilising presence that seemed to quiet the chaotic energy of the lobby. "I am here out of professional duty. Raphael\'s psychological state is fragile. Under intense duress, his mind may manufacture false compliance simply to escape the stimulus of interrogation."'
          },
          {
            type: 'paragraph',
            text: "Officer Vance scoffed, but Tirian's calm tone held his attention."
          },
          {
            type: 'paragraph',
            text: '"Are you profiling your own patient for me?"'
          },
          {
            type: 'paragraph',
            text: '"I am profiling the human mind," Tirian said, his eyes locking onto Officer Vance\'s with a chilling, clinical intensity. "The person who killed Mark Thorne, this Arin, is not a man who breaks under bright lights. He is a ghost of pure efficiency. He doesn\'t act out of anger or petty arguments like Raphael. He acts out of cold, geometric necessity. He leaves a signature because he views his actions as art, and an artist never allows someone else to take credit for his masterpiece indefinitely."'
          },
          {
            type: 'paragraph',
            text: "Officer Vance stared at Tirian, a faint shiver running down his spine that he couldn't quite explain. The therapist's analysis was terrifyingly accurate, yet completely detached."
          },
          {
            type: 'paragraph',
            text: '"You sound like you admire him," Officer Vance muttered, narrowing his eyes.'
          },
          {
            type: 'paragraph',
            text: '"I understand human behaviour," Tirian corrected smoothly, a polite, vacant smile touching his lips. "And as a professional, I am advising you that keeping Raphael here is chasing a shadow. You are looking for a loud man, Officer Vance. You should be looking for the quietest room in the city."'
          },
          {
            type: 'paragraph',
            text: "Officer Vance's phone buzzed in his pocket. He glanced down, his expression softening slightly as he saw the notification. He looked back up at Tirian, clearing his throat."
          },
          {
            type: 'paragraph',
            text: '"Right. Well, the quiet rooms don\'t leave filaments in the alley. I have a prior engagement tonight, Maxwell. We\'ll handle your patient by the book."'
          },
          {
            type: 'paragraph',
            text: '"Of course," Tirian said, stepping back and offering a polite nod. "Enjoy your evening, Officer Vance. I hope your date provides the... breakthrough you\'re looking for."'
          },
          {
            type: 'paragraph',
            text: 'As Officer Vance turned and walked away, adjusting his jacket for his meeting with Elara, Tirian watched him go. The detective thought he was hunting a killer, and thought he was courting a beautiful woman. In reality, he was walking straight into a dangerous web where the lines between the law, the therapist, and the elusive killer Arin were about to become terrifyingly blurred.'
          }
        ]
      }
    ]
  },
  {
    slug: 'broken-hearts',
    title: 'Broken Hearts',
    author: 'M.L.',
    genres: ['Romance', 'Revenge', 'Suspense'],
    tagline: 'You Healed My Heart',
    cover: '/broken-hearts-cover.png',
    status: 'available',
    statusLabel: 'Now published',
    summary:
      'She was once the jewel of a wealthy family, surrounded by luxury and promised a future filled with love. But one night of betrayal changed everything.',
    synopsis: [
      'She was once the jewel of a wealthy family, surrounded by luxury and promised a future filled with love. But one night of betrayal changed everything.',
      'Stripped of her identity, sold into a world of cruelty and reduced to a pawn in a ruthless game of blood and debt, she lost everything she had ever known.',
      'A tale of betrayal, cruelty, shattered dreams and the unexpected strength that can emerge from the darkest circumstances.',
      'Some stories are far from over.'
    ],
    chapterNote:
      'Enter the story of Zenya Smith. The first three chapters are free to read. Chapter Four is reserved for premium readers.',
    usesRemoteChapters: true,
    lockedChapterTitle: 'Chapter 4: The Living Ghost',
    chapters: []
  },
  {
    slug: 'deadly-alliance',
    title: 'Deadly Alliance',
    author: 'M.L.',
    genres: ['Mafia', 'Romance', 'Suspense'],
    tagline: 'In a world built on betrayal, trust can be the deadliest mistake.',
    cover: '/deadly-alliance-cover.png',
    status: 'coming-soon',
    statusLabel: 'Coming soon',
    summary:
      'A dangerous assignment takes an unexpected turn, drawing two powerful forces into a game neither can afford to lose.',
    synopsis: [
      'A dangerous assignment takes an unexpected turn, drawing two powerful forces into a game neither can afford to lose.',
      'What begins with deception soon spirals into a tangled web of secrets, betrayal and unexpected alliances. With loyalties constantly shifting and danger lurking behind every decision, distinguishing friend from enemy becomes increasingly difficult.',
      'In a world where trust is fragile and betrayal comes easily, one wrong choice could change everything.',
      'Some alliances are formed for survival. Others become the very thing that destroys you.'
    ],
    chapterNote: 'The story is being prepared for its readers. The chapters will find their home here soon.',
    chapters: []
  }
];

export const POEMS: PoemItem[] = [
  {
    id: 'the-unseen-strength',
    number: '01',
    title: 'The Unseen Strength',
    byline: 'M.L.',
    lines: `You do not have to carry storms alone,
Or build a bridge across the rising tide;
The seeds of who you are have already grown,
In quiet places where you used to hide.

The world may see the mask you wear so well,
The easy laugh, the "happy" daughter’s part.
But there’s a truth that only you can tell,
The steady rhythm of a brave, deep heart.

It’s okay if the words begin to fail,
It’s okay if you’re tired of the climb;
Within the calm, behind the heavy veil,
You’re coming home to yourself, one breath at a time.`
  },
  {
    id: 'the-price-of-peace',
    number: '02',
    title: 'The Price of Peace',
    byline: 'Behind the Walls We Built · M.L.',
    lines: `Did you finally push everyone away?
Were you so scared of always being misunderstood that you decided to push them all far away?
Do you now feel the depth of loneliness?
Terrible, right? Painful, right? Unbearable?

You told them you love being alone, you enjoyed staying alone. Why are you now suddenly bothered by that loneliness?
Is it eating you up?
Sad, right?
But there's nothing you can do.
You pushed them away.
You ruined it yourself.

You want to try fixing it? You could try, but you are only doing that to satisfy your ego.
You lost them already.
It's too late.
Give up
And let the loneliness eat you.`
  },
  {
    id: 'the-quiet-room',
    number: '03',
    title: 'The Quiet Room',
    byline: 'M.L.',
    lines: `The stars don’t ask the night to shine,
The moon don’t ask the tide to stay;
There is a space that’s only mine,
Where all the masks are put away.

The "happy" words, the weary smile,
The heavy weight of being "fine"
I’ll leave them at the door for a while,
And let the velvet silence twine.

My mind is tired, my heart is deep,
The noise of the day begins to cease;
I give myself the gift of sleep,
And in the dark, I find my peace.`
  }
];

export const PHOTO_ALBUMS: PhotoAlbum[] = [
  {
    id: 'sky',
    title: 'Open Skies',
    subtitle: 'Horizons & shifting light',
    cover: '/IMG-20260209-WA0038.jpg',
    count: 3
  },
  {
    id: 'bloom',
    title: 'In Bloom',
    subtitle: 'Petals & quiet growth',
    cover: '/20260619_092851.jpg',
    count: 3
  },
  {
    id: 'nature',
    title: "Nature's Canvas",
    subtitle: 'Stillness outdoors',
    cover: '/IMG-20260528-WA0010.jpg',
    count: 3
  },
  {
    id: 'moments',
    title: 'Little Moments',
    subtitle: 'Fragments along the way',
    cover: '/IMG-20261017-WA0014.jpg',
    count: 3
  }
];

export const PHOTOS: PhotoItem[] = [
  { id: 'sky-1', src: '/IMG-20260209-WA0038.jpg', alt: 'Open Skies study I', caption: 'Open Skies · Frame I', album: 'sky' },
  { id: 'sky-2', src: '/IMG-20260917-WA0035.jpg', alt: 'Open Skies study II', caption: 'Open Skies · Frame II', album: 'sky' },
  { id: 'sky-3', src: '/IMG-20260917-WA0037.jpg', alt: 'Open Skies study III', caption: 'Open Skies · Frame III', album: 'sky' },
  { id: 'bloom-1', src: '/20260619_092851.jpg', alt: 'In Bloom study I', caption: 'In Bloom · Frame I', album: 'bloom' },
  { id: 'bloom-2', src: '/20251126_120318.jpg', alt: 'In Bloom study II', caption: 'In Bloom · Frame II', album: 'bloom' },
  { id: 'bloom-3', src: '/IMG-20260610-WA0007.jpg', alt: 'In Bloom study III', caption: 'In Bloom · Frame III', album: 'bloom' },
  { id: 'nature-1', src: '/IMG-20260528-WA0010.jpg', alt: "Nature's Canvas study I", caption: "Nature's Canvas · Frame I", album: 'nature' },
  { id: 'nature-2', src: '/IMG-20260429-WA0097.jpg', alt: "Nature's Canvas study II", caption: "Nature's Canvas · Frame II", album: 'nature' },
  { id: 'nature-3', src: '/20260730_153430.jpg', alt: "Nature's Canvas study III", caption: "Nature's Canvas · Frame III", album: 'nature' },
  { id: 'moments-1', src: '/IMG-20261017-WA0014.jpg', alt: 'Little Moments study I', caption: 'Little Moments · Frame I', album: 'moments' },
  { id: 'moments-2', src: '/IMG-20261007-WA0007.jpg', alt: 'Little Moments study II', caption: 'Little Moments · Frame II', album: 'moments' },
  { id: 'moments-3', src: '/IMG-20260714-WA0119.jpg', alt: 'Little Moments study III', caption: 'Little Moments · Frame III', album: 'moments' }
];

export function getBookBySlug(slug: string | undefined): BookItem | undefined {
  return BOOKS.find((book) => book.slug === slug);
}
