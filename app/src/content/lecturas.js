/* LemonByte · Lecturas: un texto y una conversación por nivel, con cuatro preguntas cada uno. Contenido propio.
 * Desde el B1, cada itinerario tiene las suyas (`track`), como los laboratorios.
 *   p: párrafos [quién habla ('' si es un texto), lo que dice]
 *   gloss: vocabulario [inglés, español]; aparece tal cual en el texto
 *   q: [pregunta, opciones (la correcta va PRIMERO; la app las baraja), prueba (fragmento literal del texto)] */
(function (root) {
'use strict';
const READS = [
  /* ── A0 ── */
  { id: 'r-a0-1', level: 'A0', kind: 'email', t: 'Hello from Dublin', es: 'Hola desde Dublín', p: [
    ['', 'Hello Ana,'],
    ['', 'My name is Tom. I am from Bristol, but now I live in Dublin. I am twenty years old. I am a student.'],
    ['', 'My house is small, but it is near the station. I live with my sister, Kate, and her black dog. The dog is big and very happy!'],
    ['', 'I drink tea every morning, and I read every night. At the weekend I eat with my friends. What do you do at the weekend?'],
    ['', 'See you soon! Tom'],
  ], gloss: [['near', 'cerca'], ['at the weekend', 'el fin de semana'], ['every night', 'todas las noches']], q: [
    ['Where does Tom live now?', ['In Dublin', 'In Bristol', 'In London'], 'now I live in Dublin'],
    ['Who is Kate?', ["Tom's sister", "Tom's teacher", "Tom's mother"], 'my sister, Kate'],
    ['What colour is the dog?', ['Black', 'White', 'Brown'], 'her black dog'],
    ['When does Tom read?', ['Every night', 'Every morning', 'On Mondays'], 'I read every night'],
  ] },
  { id: 'r-a0-2', level: 'A0', kind: 'talk', t: 'Two coffees, please', es: 'Dos cafés, por favor', p: [
    ['Waiter', 'Good morning! What would you like?'],
    ['Sara', 'Hello. Two coffees, please. One with milk and one black.'],
    ['Waiter', 'Of course. Would you like some food? The apple cake is very good today.'],
    ['Sara', 'Yes, please. One cake. How much is it?'],
    ['Waiter', 'The coffees are two euros each and the cake is three euros. That is seven euros.'],
    ['Sara', 'Here you are, ten euros.'],
    ['Waiter', 'Thank you. And here is your change: three euros. Your table is near the window.'],
    ['Sara', 'Thank you. Goodbye!'],
  ], gloss: [['each', 'cada uno'], ['change', 'cambio (dinero)'], ['window', 'ventana']], q: [
    ['How many coffees does Sara want?', ['Two', 'One', 'Three'], 'Two coffees, please'],
    ['What food does she buy?', ['Apple cake', 'Bread', 'An egg'], 'The apple cake is very good today'],
    ['How much is everything?', ['Seven euros', 'Three euros', 'Ten euros'], 'That is seven euros'],
    ['Where is the table?', ['Near the window', 'Near the door', 'In the street'], 'Your table is near the window'],
  ] },

  /* ── A1 ── */
  { id: 'r-a1-1', level: 'A1', kind: 'email', t: 'Your first day', es: 'Tu primer día', p: [
    ['', 'Dear Marcos,'],
    ['', 'Welcome to the team! Your first day is Monday 3 March. Please come to the office at half past nine, not at nine, because we have a short meeting first.'],
    ['', 'The office is next to the train station, on the second floor. The lift does not work this week, so please take the stairs. Ask for Julia at the front desk. She has your badge and your new laptop.'],
    ['', 'We usually have lunch at one. There is a kitchen with a fridge, so you can bring your own food. On Mondays, some of us go to the Italian restaurant opposite the office. Come with us!'],
    ['', 'If you have a problem, call me. My number is at the end of this email.'],
    ['', 'See you on Monday, Helen'],
  ], gloss: [['welcome', 'te damos la bienvenida'], ['lift', 'ascensor'], ['front desk', 'recepción'], ['badge', 'acreditación']], q: [
    ['What time does Marcos start on his first day?', ['At 9:30', 'At 9:00', 'At 1:00'], 'at half past nine, not at nine'],
    ['Why does he need to use the stairs?', ['The lift is not working', 'The office is on the first floor', 'Helen likes the stairs'], 'The lift does not work this week'],
    ['Who has his laptop?', ['Julia', 'Helen', 'Nobody'], 'She has your badge and your new laptop'],
    ['Where is the Italian restaurant?', ['Opposite the office', 'In the station', 'On the second floor'], 'the Italian restaurant opposite the office'],
  ] },
  { id: 'r-a1-2', level: 'A1', kind: 'talk', t: 'I need an appointment', es: 'Necesito una cita', p: [
    ['Receptionist', 'Green Street Health Centre, good morning.'],
    ['Daniel', 'Good morning. I need to see a doctor, please. I have a headache and a fever.'],
    ['Receptionist', 'I am sorry to hear that. How long have you felt like this?'],
    ['Daniel', 'Two days. I feel very tired too.'],
    ['Receptionist', 'OK. Doctor Reed is free today at quarter to five. Is that good for you?'],
    ['Daniel', 'I finish work at five. Do you have anything tomorrow?'],
    ['Receptionist', 'Yes, tomorrow morning at ten past eight.'],
    ['Daniel', 'Perfect. My name is Daniel Ortiz.'],
    ['Receptionist', 'Thank you, Daniel. Please drink a lot of water and rest. And bring your health card tomorrow.'],
  ], gloss: [['fever', 'fiebre'], ['health card', 'tarjeta sanitaria'], ['rest', 'descansar']], q: [
    ['What is the problem with Daniel?', ['He has a headache and a fever', 'His back hurts', 'He has a cough'], 'I have a headache and a fever'],
    ['Why does he not go today?', ['He is at work then', 'The doctor is on holiday', 'He feels better'], 'I finish work at five'],
    ['When is his appointment?', ['Tomorrow at 8:10', 'Today at 4:45', 'Tomorrow at 10:00'], 'tomorrow morning at ten past eight'],
    ['What does he need to bring?', ['His health card', 'A bottle of water', 'His medicine'], 'bring your health card tomorrow'],
  ] },

  /* ── A2 ── */
  { id: 'r-a2-1', level: 'A2', kind: 'post', t: 'A weekend without a plan', es: 'Un fin de semana sin plan', p: [
    ['', 'Last month, my friend Lucy and I decided to go to the mountains. We did not book a hotel, because we thought it would be easy to find one. That was our first mistake.'],
    ['', 'When we arrived on Friday evening, every hotel in the village was full. There was a bike race that weekend! A kind woman in a bakery told us that her brother had a small farm, five kilometres away. We called him, and he said we could sleep there.'],
    ['', 'The room was simple, but the breakfast was the best I have ever had: warm bread, eggs and honey from the farm. On Saturday it rained all day, so we could not walk. Instead, the farmer taught us how to make cheese.'],
    ['', 'We only took three photos, and we never saw the top of the mountain. But we are going back in September. This time, we have already booked the room at the farm.'],
  ], gloss: [['village', 'pueblo'], ['bakery', 'panadería'], ['farm', 'granja'], ['honey', 'miel']], q: [
    ['Why were the hotels full?', ['There was a sports event', 'It was a public holiday', 'They were closed for the winter'], 'There was a bike race that weekend'],
    ['Who helped them find a place to sleep?', ['A woman in a bakery', 'A hotel receptionist', "Lucy's brother"], 'A kind woman in a bakery told us'],
    ['What did they do on Saturday?', ['They learned to make cheese', 'They walked to the top', 'They took a lot of photos'], 'the farmer taught us how to make cheese'],
    ['What is different about the next trip?', ['They have a reservation', 'They are going with more friends', 'They are staying in a hotel'], 'we have already booked the room'],
  ] },
  { id: 'r-a2-2', level: 'A2', kind: 'call', t: 'Announcement at gate 12', es: 'Aviso en la puerta 12', p: [
    ['Announcement', 'Good afternoon. This is an announcement for passengers on flight 482 to Lisbon. Your flight is delayed because of strong winds. The new departure time is ten past six.'],
    ['Announcement', 'Please note that the gate has also changed. You should now go to gate 27, not gate 12. Gate 27 is on the first floor, and it takes about ten minutes to walk there.'],
    ['Announcement', 'We are sorry for the delay. You can get a free sandwich and a drink at the Blue Café. You have to show your boarding pass.'],
    ['Announcement', 'If you have another flight from Lisbon tonight, do not wait at the gate. Please speak to our staff at the information desk as soon as possible. Thank you for your patience.'],
  ], gloss: [['delayed', 'retrasado'], ['gate', 'puerta de embarque'], ['boarding pass', 'tarjeta de embarque'], ['staff', 'personal']], q: [
    ['Why is the flight late?', ['The weather is bad', 'The plane is broken', 'The staff are late'], 'because of strong winds'],
    ['Where do passengers have to go now?', ['Gate 27', 'Gate 12', 'The ground floor'], 'You should now go to gate 27'],
    ['What do you need to get free food?', ['Your boarding pass', 'Your passport', 'Ten euros'], 'You have to show your boarding pass'],
    ['Who should go to the information desk?', ['People with another flight tonight', 'Everyone on the flight', 'People who want a drink'], 'If you have another flight from Lisbon tonight'],
  ] },

  /* ── B1 · inglés general ── */
  { id: 'r-b1-g1', level: 'B1', track: 'general', kind: 'post', t: 'Four people, one bathroom', es: 'Cuatro personas, un baño', p: [
    ['', 'When I moved to Leeds to study, I had never lived with strangers before. There were four of us in the flat: Priya, who was training to be a nurse; Marek, who cooked for everybody; Ellie, who was hardly ever at home; and me.'],
    ['', 'The first two weeks were a disaster. Nobody did the washing-up, the rubbish was never taken out, and every morning there was a queue for the bathroom. We were all polite, so nobody complained. We just wrote little notes and stuck them on the fridge.'],
    ['', 'In the end, it was Priya who solved the problem. She often worked at night, so noise was much worse for her than for the rest of us. One evening she made tea, turned off the TV and said, "Let\'s stop writing notes and start talking." We agreed on three simple rules, and only three. If we had written twenty, we would have forgotten them all.'],
    ['', 'We still argue about the heating. But last month, when our contract ended, all four of us decided to stay for another year.'],
  ], gloss: [['strangers', 'desconocidos'], ['hardly ever', 'casi nunca'], ['rubbish', 'basura'], ['argue', 'discutir'], ['heating', 'calefacción']], q: [
    ['What was the problem with the notes on the fridge?', ['People used them instead of talking', 'Nobody could read them', 'Ellie threw them away'], "Let's stop writing notes and start talking"],
    ['Why was noise a bigger problem for Priya?', ['She worked at night', 'Her room was next to the kitchen', 'She was studying for exams'], 'She often worked at night'],
    ['Why did they choose only three rules?', ['More would be hard to remember', 'They could not agree on more', 'The landlord asked for three'], 'If we had written twenty, we would have forgotten them all'],
    ['How do we know that living together works now?', ['They renewed the contract', 'They never argue any more', 'They found a bigger flat'], 'all four of us decided to stay for another year'],
  ] },
  { id: 'r-b1-g2', level: 'B1', track: 'general', kind: 'call', t: 'The suitcase that went to Oslo', es: 'La maleta que se fue a Oslo', p: [
    ['Agent', 'Lost luggage, how can I help you?'],
    ['Nadia', "Hi. I landed from Rome two hours ago, but my suitcase hasn't arrived."],
    ['Agent', "I'm sorry about that. Could you give me the number on your luggage receipt?"],
    ['Nadia', "Sure, it's 5-5-0-8-1. It's a dark green suitcase with a yellow ribbon."],
    ['Agent', "Thank you. Right, I've found it. I'm afraid it was put on a flight to Oslo by mistake."],
    ['Nadia', "Oslo? But I've got a wedding tomorrow afternoon! My dress is in there."],
    ['Agent', "I understand. There's a flight back tonight, so it should be here by seven tomorrow morning. We can deliver it to your hotel before eleven."],
    ['Nadia', "And if it doesn't arrive in time?"],
    ['Agent', "In that case, you can buy what you need and we'll pay you back, as long as you keep the receipts. I'll send you the details by text message."],
    ['Nadia', "OK. Please send them now, while I'm on the phone. I'd rather be sure."],
  ], gloss: [['by mistake', 'por error'], ['ribbon', 'cinta'], ['deliver', 'entregar'], ['pay you back', 'devolverte el dinero'], ['as long as', 'siempre que']], q: [
    ['What happened to the suitcase?', ['It was sent to the wrong city', 'It was stolen in Rome', 'It was damaged on the plane'], 'it was put on a flight to Oslo by mistake'],
    ['Why is Nadia so worried?', ['She needs a dress for tomorrow', 'She is flying again tonight', 'Her passport is inside'], "I've got a wedding tomorrow afternoon"],
    ['When should she get the suitcase?', ['Before eleven tomorrow', 'At seven tonight', 'After the wedding'], 'We can deliver it to your hotel before eleven'],
    ['What must she do to get her money back?', ['Keep the receipts', 'Go back to the airport', 'Call the shop'], 'as long as you keep the receipts'],
  ] },

  /* ── B1 · inglés de IT ── */
  { id: 'r-b1-t1', level: 'B1', track: 'it', kind: 'email', t: 'Ticket 3187: the printer is fine', es: 'Ticket 3187: la impresora está bien', p: [
    ['', 'Hi Carol,'],
    ['', 'Thanks for your ticket. You told us that the printer on the third floor had stopped working after the weekend. I have looked into it, and the printer itself is fine.'],
    ['', 'On Saturday night we replaced an old network switch. All the devices on your floor were given a new IP address, but your laptop was still sending documents to the old one. That is why the printer showed no error message: it never received anything.'],
    ['', 'I have already updated the settings remotely, so you do not need to install anything. Please restart your laptop and print a test page. If it still fails, reply to this email with a screenshot, and I will come up before lunch.'],
    ['', 'One more thing: eleven documents were waiting in the queue. I have deleted them, because some of them contained salary information and they would have been printed all at once. Please send again only the ones you really need.'],
    ['', 'Kind regards, Imran · IT Support'],
  ], gloss: [['looked into it', 'investigado'], ['devices', 'dispositivos'], ['settings', 'configuración'], ['queue', 'cola'], ['at once', 'a la vez']], q: [
    ['What was the root cause?', ['The printer had a new address', 'The printer was out of paper', 'The laptop had a virus'], 'your laptop was still sending documents to the old one'],
    ['Why was there no error message?', ['The printer received nothing', 'The screen was broken', 'Imran turned it off'], 'it never received anything'],
    ['What does Carol have to do first?', ['Restart her laptop', 'Install an update', 'Send a screenshot'], 'Please restart your laptop and print a test page'],
    ['Why did Imran delete the queue?', ['It could expose private data', 'The files were too big', 'Carol asked him to'], 'some of them contained salary information'],
  ] },
  { id: 'r-b1-t2', level: 'B1', track: 'it', kind: 'call', t: 'Is this really IT?', es: '¿De verdad eres de informática?', p: [
    ['Caller', "Hi, this is Mike from IT. We've detected a problem with your account. I need your password to fix it."],
    ['Lena', "My password? I thought IT never asked for that."],
    ['Caller', "Normally we don't, but this is urgent. If we don't fix it in ten minutes, you'll lose all your files."],
    ['Lena', "I see. Which office are you calling from?"],
    ['Caller', "Head office. Look, we're running out of time."],
    ['Lena', "Then I'll hang up and call the help desk number on our intranet. If it's real, they'll have a ticket."],
    ['Caller', "There's no need to do that. They're very busy today."],
    ['Lena', "I'm sorry, but that's our policy. Goodbye."],
    ['Help desk', "Help desk, Sofia speaking."],
    ['Lena', "Hi Sofia. Someone called Mike has just asked for my password. I didn't give it to him."],
    ['Help desk', "Well done. There's no Mike in our team. Yours is the third call like this today, so I'll warn everybody now."],
  ], gloss: [['running out of time', 'quedándonos sin tiempo'], ['hang up', 'colgar'], ['help desk', 'soporte'], ['warn', 'avisar']], q: [
    ['How does the caller put pressure on Lena?', ['He says she will lose her files', 'He says her boss is angry', 'He offers her money'], "you'll lose all your files"],
    ['How does Lena check his story?', ['She calls the official number', 'She asks for his email', 'She searches for his name online'], 'call the help desk number on our intranet'],
    ['What does the caller say about the help desk?', ['It is too busy', 'It is closed today', 'It has a new number'], "They're very busy today"],
    ['What will Sofia do next?', ['Tell all the staff', "Change Lena's password", 'Call Mike back'], "I'll warn everybody now"],
  ] },

  /* ── B2 · inglés general ── */
  { id: 'r-b2-g1', level: 'B2', track: 'general', kind: 'article', t: 'Thirty days with a boring phone', es: 'Treinta días con un móvil aburrido', p: [
    ['', 'I had always told myself that I was not addicted to my phone. Then an app informed me that I had picked it up 140 times in a single day. I was so annoyed that I immediately picked it up again to tell a friend about it.'],
    ['', 'So for thirty days I swapped my smartphone for the cheapest model I could find: calls, text messages and a torch. The first week was far harder than I had expected, although not for the reasons I had imagined. I did not miss the news or the videos. What I missed was having somewhere to look while I was waiting for a bus.'],
    ['', 'By the third week, something had changed. I had read two novels and, to my surprise, I was sleeping better. On the other hand, my social life had become everybody else\'s problem. Friends had to phone me to change a plan, and one of them admitted that she had simply stopped inviting me.'],
    ['', 'Would I recommend it? Not entirely. When the month was over I went back to my smartphone, but it now spends the night in the kitchen. Giving it up completely turned out to be unrealistic; giving it a bedtime was not.'],
  ], gloss: [['swapped', 'cambié'], ['torch', 'linterna'], ['annoyed', 'molesto'], ['turned out to be', 'resultó ser'], ['bedtime', 'hora de acostarse']], q: [
    ['What is funny about the first paragraph?', ['The writer reacts by using the phone', 'The app gave a false number', 'The friend had the same app'], 'I immediately picked it up again to tell a friend about it'],
    ['What did the writer miss most?', ['Something to do while waiting', 'Watching videos', 'Reading the news'], 'having somewhere to look while I was waiting for a bus'],
    ['What was the main drawback?', ['Other people found it inconvenient', 'The phone kept breaking', 'The writer slept badly'], "my social life had become everybody else's problem"],
    ['What is the final conclusion?', ['Limits work better than quitting', 'Everyone should give up smartphones', 'The experiment was a waste of time'], 'Giving it up completely turned out to be unrealistic'],
  ] },
  { id: 'r-b2-g2', level: 'B2', track: 'general', kind: 'talk', t: 'The wrong wedding', es: 'La boda equivocada', p: [
    ['Presenter', "Today's story comes from Owen, who once spent two hours at the wrong wedding. Owen, how on earth did that happen?"],
    ['Owen', "Well, my cousin was getting married in a big country hotel. What I didn't know was that the hotel had two weddings that day, one in each wing."],
    ['Presenter', "And you turned left instead of right."],
    ['Owen', "Exactly. I was late, so I just slipped in at the back. I didn't recognise anyone, but it's a huge family, so I didn't think much of it."],
    ['Presenter', "When did you realise?"],
    ['Owen', "During the speeches. The father of the bride started talking about her childhood in Canada. My cousin has never been to Canada. By then I'd already eaten the starter, and I'd signed the guest book."],
    ['Presenter', "Did you run?"],
    ['Owen', "I tried to! But the bride's grandmother caught me at the door. I had to confess. She laughed so much that she made me stay for a dance, and then walked me to the other wedding herself."],
    ['Presenter', "And your cousin?"],
    ['Owen', "She was furious for about a minute. These days the two couples send each other a card every Christmas. I take full credit for that."],
  ], gloss: [['wing', 'ala (de un edificio)'], ['slipped in', 'me colé sin hacer ruido'], ['speeches', 'discursos'], ['starter', 'entrante'], ['take full credit', 'me atribuyo todo el mérito']], q: [
    ['Why did Owen end up at the wrong wedding?', ['Two were being held in the same hotel', 'He had the wrong date', 'His cousin gave him a wrong address'], 'the hotel had two weddings that day'],
    ['Why was he not suspicious at first?', ['He has a very large family', 'He had met the bride before', 'He was sitting with friends'], "it's a huge family"],
    ['What made him realise his mistake?', ['A detail in a speech', 'The name in the guest book', 'The food on the menu'], 'My cousin has never been to Canada'],
    ['How did the grandmother react?', ['She found it hilarious', 'She called the manager', 'She asked him to pay'], 'She laughed so much that she made me stay for a dance'],
  ] },

  /* ── B2 · inglés de IT ── */
  { id: 'r-b2-t1', level: 'B2', track: 'it', kind: 'report', t: 'Finding 04: other people\'s invoices', es: 'Hallazgo 04: las facturas de otros', p: [
    ['', 'Severity: High. Affected asset: customer portal, invoice download page.'],
    ['', 'Description. Once logged in, customers can download their invoices as PDF files. It was observed that the portal identifies each invoice by a sequential number in the web address, but does not verify that the invoice belongs to the person requesting it.'],
    ['', 'Impact. Any customer could read the invoices of any other customer simply by changing that number. The documents include names, postal addresses and the last four digits of bank accounts. No evidence of previous abuse was found in the logs provided, although these only cover the last thirty days.'],
    ['', 'Evidence. Using two test accounts supplied by the client, the team accessed one invoice belonging to the second account from the first. Testing stopped at that point, and no real customer data was viewed.'],
    ['', 'Recommendation. The server should check ownership on every request, rather than relying on the link being hidden. Replacing sequential numbers with random identifiers is advisable, but it must not be considered a fix on its own. We recommend a retest once the change has been deployed.'],
  ], gloss: [['asset', 'activo'], ['sequential', 'correlativo'], ['belongs to', 'pertenece a'], ['relying on', 'confiar en'], ['advisable', 'recomendable'], ['on its own', 'por sí solo']], q: [
    ['What is the underlying problem?', ['The server does not check ownership', 'The PDF files are not encrypted', 'Passwords are too short'], 'does not verify that the invoice belongs to the person requesting it'],
    ['Why is "no evidence of abuse" not fully reassuring?', ['The logs only go back a month', 'The logs had been deleted', 'The client refused to share them'], 'these only cover the last thirty days'],
    ['How did the team limit the impact of the test?', ['They used only test accounts', 'They worked at night', 'They used a copy of the portal'], 'Using two test accounts supplied by the client'],
    ['What does the report say about random identifiers?', ['They help but are not enough', 'They solve the problem', 'They make it worse'], 'it must not be considered a fix on its own'],
  ] },
  { id: 'r-b2-t2', level: 'B2', track: 'it', kind: 'call', t: 'Kick-off call', es: 'Reunión de arranque', p: [
    ['Consultant', "Thanks for joining, everyone. Before we start testing on Monday, I'd like to go over the scope once more."],
    ['Client', "Sure. The website and the mobile app are in. The payment system is out, because it's run by a third party and we don't have their permission."],
    ['Consultant', "Understood. We won't touch it. What about the testing window?"],
    ['Client', "I'd rather you worked in the evening, from eight to midnight. We have a sales campaign on, and any downtime during the day would hurt."],
    ['Consultant', "That works, but it means we'll need an extra two days. I can push the report back to the twenty-first."],
    ['Client', "The twenty-first is fine, as long as you tell us about anything critical straight away. I don't want to read about it in the report two weeks later."],
    ['Consultant', "Of course. Anything critical, we phone you within the hour, day or night. Who's the point of contact?"],
    ['Client', "Me until ten. After that, call Amir. He's on call that week, and he can switch things off if he has to."],
    ['Consultant', "Perfect. I'll put all this in writing this afternoon. We don't start until you've signed it."],
  ], gloss: [['go over', 'repasar'], ['downtime', 'tiempo de inactividad'], ['push the report back', 'retrasar el informe'], ['straight away', 'de inmediato'], ['on call', 'de guardia'], ['in writing', 'por escrito']], q: [
    ['Why is the payment system out of scope?', ['Its owner has not authorised it', 'It is too old to test', 'It was tested last year'], "we don't have their permission"],
    ['Why does the client prefer evenings?', ['To protect daytime sales', 'Because it is cheaper', 'Because staff work at night'], 'any downtime during the day would hurt'],
    ['What is the consequence of that choice?', ['The project takes longer', 'The app is removed from the scope', 'The price goes down'], "we'll need an extra two days"],
    ['Who should they call at eleven at night?', ['Amir', 'The client', 'The payment provider'], 'After that, call Amir'],
  ] },

  /* ── C1 · inglés general ── */
  { id: 'r-c1-g1', level: 'C1', track: 'general', kind: 'article', t: 'In defence of the slow library', es: 'En defensa de la biblioteca lenta', p: [
    ['', 'Every few years, somebody proposes closing the public library on the grounds that everything it contains is available on a phone. The argument sounds modern, and it is almost entirely beside the point.'],
    ['', 'To begin with, it assumes that a library is a warehouse for books. Anyone who has set foot in one recently knows better. On a wet Tuesday in my town, there are teenagers revising, a retired electrician learning to use a tablet, and at least two people who are there chiefly because it is warm. None of them is being sold anything, which makes the building close to unique on the high street.'],
    ['', 'Admittedly, libraries cost money, and councils do not have much of it. It would be naive to pretend that keeping one open never means closing something else. Yet the savings tend to be counted with great precision, whereas the losses are waved away as sentimental. A service that cannot be measured is not necessarily a service that does nothing.'],
    ['', 'None of this means that libraries should be preserved in aspic. The one I use lends out drills, seeds and musical instruments, and is all the better for it. What deserves protecting is not the shelves but the principle behind them: that there should be at least one door in every town through which anybody may walk, stay as long as they like, and owe nothing on the way out.'],
  ], gloss: [['on the grounds that', 'con el argumento de que'], ['beside the point', 'irrelevante'], ['high street', 'calle comercial'], ['admittedly', 'hay que reconocer que'], ['waved away', 'despachadas sin más'], ['preserved in aspic', 'conservadas sin cambiar nada']], q: [
    ["What is the writer's main objection to the closure argument?", ['It misunderstands what a library is for', 'It exaggerates how many people own phones', 'It comes from people who dislike reading'], 'it assumes that a library is a warehouse for books'],
    ['What makes the library "close to unique"?', ['Nobody there is treated as a customer', 'It is the oldest building in town', 'It opens on Tuesdays'], 'None of them is being sold anything'],
    ['What does the writer concede?', ['Funding a library has a real cost', 'Most books are now out of date', 'The savings are impossible to calculate'], 'It would be naive to pretend'],
    ["What is the writer's attitude to change in libraries?", ['Welcoming, if the principle survives', 'Hostile to anything but books', 'Indifferent, since it is inevitable'], 'is all the better for it'],
  ] },
  { id: 'r-c1-g2', level: 'C1', track: 'general', kind: 'talk', t: 'Four days, same pay?', es: '¿Cuatro días, el mismo sueldo?', p: [
    ['Host', "Should we all be working a four-day week? Dr Hale has studied companies that tried it. Mr Boyd runs a chain of care homes. Dr Hale, you're broadly in favour?"],
    ['Hale', "Broadly, yes, with a caveat. In the firms I looked at, output held up remarkably well. But bear in mind that these were volunteers. Companies that expect a trial to fail don't tend to sign up for one."],
    ['Boyd', "And that's precisely my point. In an office, you can cut a pointless meeting. I can't cut breakfast for eighty residents. If my staff work four days, somebody has to be paid for the fifth."],
    ['Host', "So it's a perk for people with desk jobs?"],
    ['Hale', "It risks becoming one, I'd grant you that. Having said that, care homes lose a fortune replacing burnt-out staff. If shorter weeks kept people in the job, part of that fifth day would pay for itself."],
    ['Boyd', "Part of it, perhaps. I'd be the first to try it if anyone could tell me how big that part was. So far, nobody has."],
    ['Hale', "Which is a fair challenge. We need trials in hospitals and care homes, not just in software companies."],
    ['Host', "It sounds as though you two disagree rather less than I'd hoped."],
    ['Boyd', "We disagree about the maths. Not about whether people are exhausted."],
  ], gloss: [['caveat', 'salvedad'], ['held up', 'se mantuvo'], ['bear in mind', 'ten en cuenta'], ['perk', 'ventaja laboral'], ['burnt-out', 'agotado por el trabajo'], ["I'd grant you that", 'eso te lo concedo']], q: [
    ["What weakness does Dr Hale admit in her own research?", ['The companies chose to take part', 'The trials were too short', 'Output was not measured'], "Companies that expect a trial to fail don't tend to sign up for one"],
    ["Why is Mr Boyd's business different?", ['Its work cannot simply be reduced', 'Its staff prefer five days', 'It is too small for a trial'], "I can't cut breakfast for eighty residents"],
    ['How might shorter weeks partly pay for themselves?', ['Fewer staff would leave', 'Residents would pay more', 'Meetings would be shorter'], 'If shorter weeks kept people in the job'],
    ['What do the two guests agree on?', ['Workers are worn out', 'The policy is unaffordable', 'Software firms should stop the trials'], 'Not about whether people are exhausted'],
  ] },

  /* ── C1 · inglés de IT ── */
  { id: 'r-c1-t1', level: 'C1', track: 'it', kind: 'policy', t: 'Policy on the use of AI assistants', es: 'Política de uso de asistentes de IA', p: [
    ['', '1. Purpose. This policy sets out the conditions under which staff may use AI assistants for work. Its aim is not to discourage their use, but to ensure that accountability for the outcome remains with a person.'],
    ['', '2. Permitted use. Staff may use the approved assistants listed on the intranet to draft, summarise or translate text and to review code. Any output that is sent outside the company, or on which a decision is based, shall first be checked by a member of staff who is competent to judge it. "The assistant said so" shall not be accepted as a justification.'],
    ['', '3. Prohibited use. Personal data, credentials and client information shall not be entered into any assistant, whether approved or not, unless the Data Protection Officer has authorised the specific case in writing. Assistants shall not be used to take decisions on recruitment, pay or dismissal.'],
    ['', '4. Exceptions. Requests shall be submitted to the Information Security team, stating the business need and the expected duration. Exceptions are granted for a maximum of six months and lapse automatically unless renewed.'],
    ['', '5. Incidents. Anyone who becomes aware that information has been disclosed in breach of section 3 shall report it on the same working day. Staff who report their own mistakes promptly and in good faith will not be disciplined for the mistake itself.'],
  ], gloss: [['sets out', 'establece'], ['accountability', 'rendición de cuentas'], ['shall', 'deberá'], ['dismissal', 'despido'], ['lapse', 'caducan'], ['in good faith', 'de buena fe']], q: [
    ["What is the policy's underlying principle?", ['A human answers for the result', 'AI should be avoided where possible', 'Only the security team may use AI'], 'accountability for the outcome remains with a person'],
    ['An employee wants to paste a client contract into an approved assistant. What applies?', ['Written authorisation is needed first', 'It is allowed, as the tool is approved', 'It is allowed if a colleague checks the output'], 'unless the Data Protection Officer has authorised the specific case in writing'],
    ['What happens to an exception after six months?', ['It expires unless it is renewed', 'It becomes permanent', 'It is reviewed by the client'], 'lapse automatically unless renewed'],
    ['Why might section 5 protect people who confess?', ['To encourage early reporting', 'To avoid informing the client', 'To save time on investigations'], 'Staff who report their own mistakes promptly'],
  ] },
  { id: 'r-c1-t2', level: 'C1', track: 'it', kind: 'talk', t: 'Fifteen minutes with the board', es: 'Quince minutos con el consejo', p: [
    ['Chair', "You've asked for a substantial increase in the security budget. We had no serious incidents last year. Why now?"],
    ['Ruiz', "With respect, we had no serious incidents that we know of. We currently keep logs for a week. If somebody had been in the network in March, we'd have no way of telling you."],
    ['Finance', "I see your point, but it's a slightly unsettling argument. You're asking us to pay for what we can't see."],
    ['Ruiz', "Fair enough, so let me put it another way. If the ordering system went down tomorrow, restoring it would take us about four days. You told me in June that we could survive one."],
    ['Finance', "I did. I wasn't aware the gap was that wide."],
    ['Ruiz', "Nor was I, until we ran the drill. Two thirds of what I'm asking for closes that gap. The remainder pays for longer logs and could be postponed until next year if need be."],
    ['Chair', "So if we approved only the first part?"],
    ['Ruiz', "We'd recover in a day, but we still wouldn't know how they got in. I could live with that for a year, provided the board accepts the risk formally and it goes in the minutes."],
    ['Chair', "That's refreshingly clear. Let's approve the first part today, and look at the logs again in the autumn."],
  ], gloss: [['substantial', 'considerable'], ['unsettling', 'inquietante'], ['drill', 'simulacro'], ['the remainder', 'el resto'], ['if need be', 'si hace falta'], ['minutes', 'acta']], q: [
    ['Why does Ruiz say "that we know of"?', ['Short log retention hides the truth', 'An incident was kept secret', 'The board ignored a report'], "we'd have no way of telling you"],
    ['Which argument finally persuades the finance director?', ['The gap between need and reality', 'The cost of a possible fine', 'The example of a competitor'], "I wasn't aware the gap was that wide"],
    ['What does Ruiz ask for if only part is approved?', ['A recorded acceptance of the risk', 'A larger team next year', 'A second drill in the autumn'], 'provided the board accepts the risk formally'],
    ['What will the company still lack after the decision?', ['A way to trace how an attack began', 'A way to restore orders quickly', 'A budget for recovery'], "we still wouldn't know how they got in"],
  ] },
];
if (typeof module !== 'undefined' && module.exports) module.exports = READS;
else root.LEMONBYTE_READS = READS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
