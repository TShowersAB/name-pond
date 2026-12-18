window.CURATED=(function(){
var DB={};
function seed(cat,rows){rows.forEach(function(r){DB[r[0].toLowerCase()]={name:r[0],cat:cat,pron:r[1],origin:r[2],meaning:r[3],figs:r[4],fact:r[5]};});}
seed("f",[
["Olivia","oh-LIV-ee-uh","Latin","“Olive tree,” an old symbol of peace.",["Olivia, the countess in Shakespeare’s Twelfth Night","Olivia de Havilland, two-time Oscar-winning actress"],"Shakespeare used the name for a countess in Twelfth Night, written around 1601."],
["Amelia","uh-MEEL-yuh","Germanic","From a root meaning “work,” so it suggests someone industrious.",["Amelia Earhart, first woman to fly solo across the Atlantic (1932)","Amelia Bloomer, 19th-century women’s rights and dress reform campaigner"],"Earhart’s 1932 Atlantic crossing took just under 15 hours."],
["Charlotte","SHAR-lut","French","Feminine form of Charles, which means “free person.”",["Charlotte Brontë, author of Jane Eyre","Queen Charlotte, wife of King George III"],"Charlotte, North Carolina is named after Queen Charlotte."],
["Eleanor","EL-uh-nor","Old French","The origin is debated. One theory is “the other Aenor,” after Eleanor of Aquitaine’s mother.",["Eleanor of Aquitaine, queen of both France and England","Eleanor Roosevelt, US First Lady and a leader in drafting the Universal Declaration of Human Rights"],"Eleanor of Aquitaine is often credited with spreading the name across medieval Europe."],
["Ada","AY-duh","Germanic","“Noble.”",["Ada Lovelace, who published the first computer algorithm in 1843"],"Lovelace’s father was the poet Lord Byron."],
["Maya","MY-uh","Many roots","Sanskrit for “illusion” or “magic.” In Greek myth, Maia was a mother of Hermes.",["Maya Angelou, poet and memoirist","Maia, Greek goddess and mother of Hermes"],"The month of May is often said to be named for the goddess Maia."],
["Frida","FREE-duh","Germanic","“Peace.”",["Frida Kahlo, Mexican painter"],"More than a third of Kahlo’s paintings are self-portraits."],
["Marie","muh-REE","Latin and Hebrew","French form of Mary, from Hebrew Miryam, whose meaning is uncertain.",["Marie Curie, Nobel Prize winner in physics and chemistry","Marie Antoinette, last queen of France before the Revolution"],"Curie is the only person to win Nobel Prizes in two different sciences."],
["Clara","KLAIR-uh","Latin","“Bright” or “clear.”",["Clara Barton, founder of the American Red Cross (1881)","Clara Schumann, 19th-century concert pianist and composer"],"The English words clarity and clear come from the same Latin root."],
["Zora","ZOR-uh","Slavic","“Dawn.”",["Zora Neale Hurston, author of Their Eyes Were Watching God (1937)"],"In several Slavic languages, zora is the word for dawn."],
["Iris","EYE-ris","Greek","“Rainbow.”",["Iris, Greek goddess and messenger of the gods","Iris Murdoch, novelist and philosopher"],"The flower and the colored ring of your eye are both named for the rainbow."],
["Nora","NOR-uh","Latin","Short form of Honora or Eleanor. Honora comes from “honor.”",["Nora, heroine of Ibsen’s A Doll’s House (1879)","Nora Ephron, writer and film director"],"Ibsen’s play ends with Nora walking out the door, which shocked audiences in 1879."]
]);
seed("m",[
["Liam","LEE-um","Irish","Short form of William, from Germanic “will” and “helmet”: a resolute protector.",["Liam Cosgrave, Irish Taoiseach from 1973 to 1977","William the Conqueror, bearer of the name it comes from"],"Liam began as an Irish nickname for William and became a name of its own."],
["Noah","NOH-uh","Hebrew","“Rest” or “comfort.”",["Noah, the ark builder of Genesis","Noah Webster, who published An American Dictionary of the English Language in 1828"],"Webster’s dictionary held about 70,000 entries."],
["Henry","HEN-ree","Germanic","“Home ruler.”",["Henry VIII of England","Henry Ford, automobile manufacturer","Henry David Thoreau, author of Walden"],"Eight English kings have been named Henry."],
["Theodore","THEE-uh-dor","Greek","“Gift of God.”",["Theodore Roosevelt, 26th US president","Theodor Geisel, better known as Dr. Seuss"],"The teddy bear is named after Theodore “Teddy” Roosevelt."],
["Oscar","OSS-ker","Irish","Often read as “deer-lover.”",["Oscar Wilde, playwright","Oscar Peterson, jazz pianist"],"In Irish legend, Oscar was a warrior and grandson of the hero Fionn mac Cumhaill."],
["Isaac","EYE-zik","Hebrew","“He laughs.”",["Isaac Newton, who described gravity and the laws of motion","Isaac Asimov, science fiction author"],"Asimov wrote or edited more than 500 books."],
["Felix","FEE-liks","Latin","“Lucky” or “happy.”",["Felix Mendelssohn, Romantic-era composer","Sulla, the Roman general who took the title Felix, “the fortunate”"],"Felix the Cat was one of the first big cartoon stars, in the 1920s."],
["Leo","LEE-oh","Latin","“Lion.”",["Leo Tolstoy, author of War and Peace","Pope Leo I, “Leo the Great,” who met Attila the Hun in 452"],"Leo is also a zodiac sign and a constellation."],
["Miles","MYLZ","Latin","Possibly “soldier.” The origin is debated.",["Miles Davis, jazz trumpeter","Miles Standish, military leader of Plymouth Colony"],"Davis’s 1959 album Kind of Blue is among the best-selling jazz records ever."],
["Arthur","AR-thur","Celtic","Meaning uncertain, sometimes linked to “bear.”",["King Arthur, legendary king of Britain","Arthur Ashe, first Black man to win the Wimbledon singles title (1975)","Arthur Wellesley, Duke of Wellington, victor at Waterloo"],"Stories of King Arthur have been retold for over a thousand years."],
["Jasper","JAS-per","Persian","“Treasurer.”",["Jasper Johns, American painter","Jasper, one of the three wise men in later Christian tradition"],"Jasper is also the name of a gemstone."],
["Elias","eh-LYE-us","Greek","Greek form of Elijah, “my God is Yahweh.”",["Elias Howe, who patented a sewing machine in 1846","Elias Canetti, Nobel laureate in literature, 1981"],"The original Elijah appears in the Hebrew Bible as a prophet."]
]);
seed("x",[
["Rowan","ROH-un","Gaelic","“Little red one,” and the name of the rowan tree.",["Rowan Williams, former Archbishop of Canterbury"],"In Celtic folklore, rowan trees were planted near homes to guard against bad luck."],
["Avery","AY-vuh-ree","Old English","A Norman form of Alberic, “elf ruler.”",["Oswald Avery, who showed in 1944 that DNA carries genetic information"],"Once a surname and mostly a boy’s name, it is now used for all genders."],
["Quinn","KWIN","Irish","From Ó Cuinn, “descendant of Conn.” Conn means “chief” or “wisdom.”",["Anthony Quinn, Oscar-winning actor"],"Like many Irish surnames, it is now widely used as a first name."],
["Sage","SAYJ","Latin","“Wise.” Also the herb.",["The Seven Sages of ancient Greece, including Solon and Thales"],"The herb’s Latin name, salvia, comes from a word meaning “to be healthy.”"],
["River","RIV-er","English","Simply the word river, a nature name.",["River Phoenix, actor (1970–1993)"],"Nature names like River have grown in popularity over the past few decades."],
["Jordan","JOR-dun","Hebrew","“To flow down,” from the Jordan River.",["Barbara Jordan, first Southern Black woman elected to the US House (1972)","Michael Jordan, basketball player"],"Crusaders brought Jordan River water home to baptize children, which helped make it a given name."],
["Morgan","MOR-gun","Welsh","“Sea-born” or “sea-circle.” The origin is debated.",["Morgan le Fay, enchantress of Arthurian legend","Henry Morgan, 17th-century Welsh privateer"],"Morgan is used for all genders in Wales and beyond."],
["Robin","ROB-in","English","Pet form of Robert, “bright fame.”",["Robin Hood, outlaw hero of English legend"],"The bird was named after the name, not the other way around."],
["Jules","JOOLZ","French","From Latin Julius, linked to “youthful.”",["Jules Verne, author of Around the World in Eighty Days","Jules Rimet, who founded the World Cup"],"Verne published Twenty Thousand Leagues Under the Sea in 1870."],
["Remy","REM-ee","French","“From Reims” or “oarsman,” depending on the source.",["Saint Remigius, bishop who baptized the Frankish king Clovis around 500"],"Remi, Rémy and Remy are all common spellings."],
["Sasha","SASH-uh","Russian","Pet form of Alexander or Alexandra, “defender of people.”",["Alexander the Great, the name’s best-known bearer"],"In Russia, Sasha is used for any Alexander or Alexandra."],
["Ellis","EL-iss","English","A form of Elijah, “my God is Yahweh.”",["Samuel Ellis, whose farm gave Ellis Island its name","Havelock Ellis, writer on psychology"],"About 12 million immigrants arrived through Ellis Island between 1892 and 1954."]
]);


return DB;})();
