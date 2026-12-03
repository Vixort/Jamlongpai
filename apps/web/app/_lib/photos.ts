/**
 * Photos of real events, all from Wikimedia Commons under open licences (public domain, CC BY,
 * CC BY-SA). Each is shown with its author and licence, linked to its Commons page, as the licences
 * ask. Files live in `public/photos/` as WebP, resized to at most 1920 px; nothing else was changed,
 * apart from cropping on screen.
 */
export type Photo = {
  src: string;
  width: number;
  height: number;
  /** What's in the picture, for screen readers. */
  alt: string;
  /** A few words shown on the picture. */
  caption: string;
  hazard: 'flood' | 'quake' | 'pm25' | 'wildfire' | 'fire' | 'city';
  year?: string;
  author: string;
  license: 'Public domain' | 'CC0' | 'CC BY 2.0' | 'CC BY 4.0' | 'CC BY-SA 3.0' | 'CC BY-SA 4.0';
  /** The file's page on Wikimedia Commons. */
  page: string;
  /** What we changed, if anything (the CC licences ask for it to be said). */
  edited?: string;
  /** CSS object-position when the middle of the picture isn't the part to keep. */
  focus?: string;
};

const commons = (file: string) =>
  `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(' ', '_'))}`;

export const licenseUrl: Record<Photo['license'], string | null> = {
  'Public domain': null,
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

export const photos = {
  skyline: {
    src: '/photos/login-skyline.webp',
    width: 1920,
    height: 1280,
    alt: 'ตึกสูงริมถนนสุขุมวิทกับรถไฟฟ้า BTS ยามเย็น',
    caption: 'กรุงเทพฯ ยามเย็น',
    hazard: 'city',
    author: 'Vyacheslav Argenberg',
    license: 'CC BY 4.0',
    page: commons('Bangkok skyline at sunset, BTS Skytrain, Bangkok, Thailand.jpg'),
  },
  floodSandbag: {
    src: '/photos/flood-sandbag.webp',
    width: 1920,
    height: 1280,
    alt: 'ทหารและอาสาสมัครเรียงกระสอบทรายกั้นน้ำที่ไหลเข้ามา',
    caption: 'เรียงกระสอบทรายกั้นน้ำ เขตสายไหม',
    hazard: 'flood',
    year: '2554',
    author: 'U.S. Marine Corps, Cpl. Robert J. Maurer',
    license: 'Public domain',
    page: commons('Sandbagging in Sai Mai, Bangkok, during 2011 floods.jpg'),
  },
  floodShelter: {
    src: '/photos/flood-shelter.webp',
    width: 1920,
    height: 1280,
    alt: 'ผู้อพยพนอนบนเสื่อเรียงกันเต็มโถงในศูนย์พักพิง',
    caption: 'ศูนย์พักพิงที่สนามราชมังคลากีฬาสถาน',
    hazard: 'flood',
    year: '2554',
    author: 'U.S. Marine Corps, Cpl. Robert J. Maurer',
    license: 'Public domain',
    page: commons('Flood shelter at Rajamangala Stadium, Bangkok, Thailand, October 2011.jpg'),
  },
  floodStreet: {
    src: '/photos/flood-street.webp',
    width: 1024,
    height: 631,
    alt: 'เด็กสองคนลุยน้ำท่วมสูงถึงคอกลางถนนในย่านร้านค้า',
    caption: 'ถนนกลายเป็นคลอง กรุงเทพฯ ฝั่งเหนือ',
    hazard: 'flood',
    year: '2554',
    author: 'DANIEL JULIE',
    license: 'CC BY 2.0',
    page: commons('Thailand Bangkok North Street as Large Swimming Pool (6305953305).jpg'),
  },
  floodNonthaburi: {
    src: '/photos/flood-nonthaburi.webp',
    width: 1600,
    height: 1200,
    alt: 'ถนนหน้าร้านค้าจมใต้น้ำ ป้ายและเสาไฟโผล่พ้นน้ำ',
    caption: 'น้ำท่วมถนนในนนทบุรี',
    hazard: 'flood',
    year: '2554',
    author: 'ลิดกับเป้',
    license: 'CC BY-SA 3.0',
    page: commons('Thailand, flood nontaburi 01.jpg'),
  },
  floodCars: {
    src: '/photos/flood-cars.webp',
    width: 1920,
    height: 1080,
    alt: 'รถยนต์ที่เปื้อนคราบโคลนจอดทิ้งไว้หลังน้ำลด',
    caption: 'รถที่จมน้ำ หลังน้ำลด',
    hazard: 'flood',
    year: '2554',
    author: 'M.rJirapat',
    license: 'CC BY-SA 4.0',
    page: commons('Car wrecks after the flood in Bangkok 2011.jpg'),
  },
  quakeRescue: {
    src: '/photos/quake-responders.webp',
    width: 1920,
    height: 1281,
    alt: 'เจ้าหน้าที่กู้ภัยปีนค้นหาผู้รอดชีวิตในซากอาคารคอนกรีตที่ถล่ม',
    caption: 'ค้นหาผู้รอดชีวิตในซากอาคาร สตง.',
    hazard: 'quake',
    year: '2568',
    author: 'U.S. Air Force, SSgt. Matthew Wisher',
    license: 'Public domain',
    page: commons(
      'Military and first responders work near the collapsed State Audit Office building in Bangkok after 7.7 earthquake, March 28, 2025.jpg',
    ),
  },
  quakeUsar: {
    src: '/photos/quake-usar.webp',
    width: 1920,
    height: 1280,
    alt: 'รถกู้ภัยและรถขุดทำงานที่ไซต์อาคารถล่ม มีทหารยืนรอ',
    caption: 'ทีมกู้ภัยในเมือง (USAR) ที่ไซต์อาคารถล่ม',
    hazard: 'quake',
    year: '2568',
    author: 'Adirach Toumlamoon',
    license: 'CC BY-SA 4.0',
    page: commons('Bangkok USAR Tender operate at Collapse of Thailand State Audit Office building site.jpg'),
  },
  quakeEvacuate: {
    src: '/photos/quake-evacuate.webp',
    width: 1920,
    height: 1441,
    alt: 'ผู้คนจำนวนมากอพยพออกมายืนบนทางเดินนอกห้างสรรพสินค้า',
    caption: 'อพยพออกจากห้างหลังแผ่นดินไหว',
    hazard: 'quake',
    year: '2568',
    author: 'Chainwit',
    license: 'CC BY-SA 4.0',
    page: commons('People evacuated out of a mall in Bangkok due to earthquake 28-03-2025 ( img 2).jpg'),
  },
  haze: {
    src: '/photos/haze-bangkok.webp',
    width: 1920,
    height: 1080,
    alt: 'ตึกสูงกลางกรุงเทพฯ มองเห็นจางๆ ผ่านหมอกควันสีเทา',
    caption: 'ฝุ่นคลุมเมือง มีนาคม 2562',
    hazard: 'pm25',
    year: '2562',
    author: 'Chainwit',
    license: 'CC BY-SA 4.0',
    page: commons('Bangkok haze 2019 March.jpg'),
  },
  wildfire: {
    src: '/photos/fire-maehongson.webp',
    width: 1920,
    height: 1091,
    alt: 'เปลวไฟลามไปตามใบไม้แห้งบนพื้นป่าผลัดใบ',
    caption: 'ไฟป่าในแม่ฮ่องสอน',
    hazard: 'wildfire',
    author: 'Takeaway',
    license: 'CC BY-SA 3.0',
    page: commons('Forest fire mae hong son province 01.jpg'),
  },
  fireEngine: {
    src: '/photos/fire-engine.webp',
    width: 1920,
    height: 1280,
    alt: 'รถดับเพลิงสีแดงของสำนักป้องกันและบรรเทาสาธารณภัย กรุงเทพมหานคร จอดหน้าสถานีดับเพลิง',
    caption: 'รถดับเพลิงของ กทม.',
    hazard: 'fire',
    author: 'Manrat Thiusthas',
    license: 'CC BY-SA 4.0',
    page: commons('Bangkok Fire and Rescue Department, Steyr Pumper..jpg'),
  },
  fireSantika: {
    src: '/photos/fire-santika.webp',
    width: 800,
    height: 600,
    alt: 'อาคารซานติก้าผับที่ถูกไฟไหม้ มองจากลานด้านหน้าตอนกลางคืน',
    caption: 'อาคารซานติก้าผับหลังเพลิงไหม้',
    hazard: 'fire',
    year: '2552',
    author: 'Epak',
    license: 'CC BY 2.0',
    page: commons('BangkokFire.jpg'),
    edited: 'ปรับแสง',
    focus: '50% 70%',
  },
  smokeHills: {
    src: '/photos/fire-mountains.webp',
    width: 1920,
    height: 1272,
    alt: 'ภาพมุมสูงจากเครื่องบิน ภูเขาถูกควันไฟป่าปกคลุมจนเลือนราง',
    caption: 'ควันไฟป่าคลุมภูเขาภาคเหนือ',
    hazard: 'wildfire',
    author: 'Takeaway',
    license: 'CC BY-SA 3.0',
    page: commons('Burning mountains Thailand.JPG'),
  },
  placeDindaeng: {
    src: '/photos/place-dindaeng.webp',
    width: 1280,
    height: 852,
    alt: 'วงเวียนอนุสาวรีย์ชัยสมรภูมิ รถแท็กซี่และรถเมล์วิ่งรอบ มีตึกสูงอยู่ด้านหลัง',
    caption: 'วงเวียนอนุสาวรีย์ชัยสมรภูมิ',
    hazard: 'city',
    author: 'Hans-Jürgen Neubert',
    license: 'CC BY 4.0',
    page: commons('Taxi Race Circle in Bangok 01.jpg'),
  },
  placeSiam: {
    src: '/photos/place-siam.webp',
    width: 1000,
    height: 667,
    alt: 'มุมสูงย่านปทุมวันและสยาม ตึกสำนักงานกับรางรถไฟฟ้าใต้ท้องฟ้าครึ้ม',
    caption: 'ถนนพระราม 1 และย่านสยาม',
    hazard: 'city',
    author: 'Paolobon140',
    license: 'CC0',
    page: commons('Pathumwan rd and Siam area.jpg'),
  },
  placeLadprao: {
    src: '/photos/place-ladprao.webp',
    width: 1280,
    height: 960,
    alt: 'ถนนลาดพร้าวช่วงแยกลาดพร้าว 86 มองจากสะพานลอย มีรางรถไฟฟ้าสายสีเหลืองอยู่เหนือถนน',
    caption: 'ถนนลาดพร้าว แยกลาดพร้าว 86',
    hazard: 'city',
    author: 'Dharmadana',
    license: 'CC BY-SA 4.0',
    page: commons('แยกลาดพร้าว 86.jpg'),
  },
  placeKhlongtoei: {
    src: '/photos/place-khlongtoei.webp',
    width: 1280,
    height: 960,
    alt: 'บ้านไม้หลังคาสังกะสีเรียงริมคลองในเขตคลองเตย มีคอนโดสูงอยู่ด้านหลัง',
    caption: 'บ้านริมคลอง เขตคลองเตย',
    hazard: 'city',
    author: 'Christophe95',
    license: 'CC BY-SA 4.0',
    page: commons('Khlong in Khlong Toei District 1.jpg'),
  },
  placeDoiSuthep: {
    src: '/photos/place-doisuthep.webp',
    width: 1280,
    height: 853,
    alt: 'มองจากวัดพระธาตุดอยสุเทพลงไปเห็นป่าเชิงดอยและเมืองเชียงใหม่',
    caption: 'เชียงใหม่ มองจากดอยสุเทพ',
    hazard: 'city',
    author: 'Starfizzure',
    license: 'CC BY-SA 4.0',
    page: commons('Chiang Mai from Wat Phra That Doi Suthep, January 2025.jpg'),
    focus: '80% 50%',
  },
  placePatong: {
    src: '/photos/place-patong.webp',
    width: 1280,
    height: 960,
    alt: 'อ่าวป่าตอง ชายหาดยาวกับเรือหางยาว มีเมืองและภูเขาอยู่ด้านหลัง',
    caption: 'อ่าวป่าตอง ภูเก็ต',
    hazard: 'city',
    author: 'Arnaud-Victor Monteux',
    license: 'CC BY-SA 4.0',
    page: commons('Patong Beach Phuket November 2012.jpg'),
  },
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof photos;

/** A photo for each hazard card and history entry (hazards without one keep their drawing). */
export const hazardPhoto: Partial<Record<string, Photo>> = {
  flood: photos.floodNonthaburi,
  fire: photos.fireEngine,
  quake: photos.quakeRescue,
  pm25: photos.haze,
  wildfire: photos.wildfire,
};

/** The history list shows the event itself where we have it. */
export const eventPhoto: Partial<Record<string, Photo>> = { ...hazardPhoto, fire: photos.fireSantika };

/** A real photo of each place we simulate, for the place cards. */
export const placePhoto: Partial<Record<string, Photo>> = {
  'dindaeng-ratchathewi': photos.placeDindaeng,
  'pathumwan-siam': photos.placeSiam,
  'ladprao-wanghin': photos.placeLadprao,
  khlongtoei: photos.placeKhlongtoei,
  'doi-suthep': photos.placeDoiSuthep,
  patong: photos.placePatong,
};
