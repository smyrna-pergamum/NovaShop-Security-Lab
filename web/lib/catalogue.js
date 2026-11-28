// Shop catalogue shown in the UI. Ids match the target database (server/shop-db.mjs).
// 100 products for a realistic multi-page e-commerce experience (like Temu).
// Each product has multiple images, categories, and optional badges.
import {asset} from './base.js';

// Base names that ship as real local photos in web/assets/.
const LOCAL_IMAGES = new Set(['headphones', 'backpack', 'mug', 'lamp', 'shoes', 'watch', 'camera']);

// Every other product maps to a subject-matching royalty-free Unsplash photo
// (Unsplash License: free for commercial use, no attribution required). Each id
// was verified reachable. Keyword comes from the product's `image` field, so the
// picture always matches the product instead of a random stock image.
const IMAGE_IDS = {
  smartphone: '1511707171634-5f897ff02aa9', laptop: '1496181133206-80ce9b88a853', tablet: '1544244015-0df4b3ffc6b0',
  speaker: '1608043152269-423dbba4e7e1', keyboard: '1587829741301-dc798b83add3', mouse: '1527814050087-3793815479db',
  monitor: '1527443224154-c4a3942d3acf', webcam: '1587826080692-f439cd0b70da', router: '1606904825846-647eb07f5be2',
  headset: '1618366712010-f4ae9c647dcb',
  jacket: '1551028719-00167b16eac5', dress: '1595777457583-95e059d581b8', sneakers: '1600185365926-3a2ce3cdb9eb',
  hat: '1521369909029-2afed882baee', tshirt: '1521572163474-6864f9cf17ab', jeans: '1542272604-787c3835535d',
  sunglasses: '1572635196237-14b3f281503f', belt: '1624222247344-550fb60583dc', scarf: '1520903920243-00d872a2d1c9',
  gloves: '1511556820780-d912e42b4980', boots: '1608256246200-53e635b5b65f', purse: '1584917865442-de89df76afd3',
  rug: '1600166898405-da9535204843', candle: '1603006905003-be475563bc59', vase: '1578500494198-246f612d3b3d',
  picture: '1536924940846-227afb31e2a5', 'throw-pillow': '1584100936595-c0654b55a2e2', curtain: '1513694203232-719a280e022f',
  'bed-sheets': '1522771739844-6a9f6d5f14af', blanket: '1580301762395-21ce84d00bc6', mirror: '1618220179428-22790b461013',
  clock: '1563861826100-9cb868fdbe1c', plant: '1485955900006-10f4d324d411', storage: '1594620302200-9a762244a156',
  decor: '1513161455079-7dc1de15ef3e',
  'yoga-mat': '1601925260368-ae2f83cf8b7f', dumbbell: '1517836357463-d25dfeac3438', 'running-shoes': '1542291026-7eec264c27ff',
  'water-bottle': '1602143407151-7111542de6e8', 'gym-bag': '1596870230751-ebdfce98ec42', 'fitness-tracker': '1575311373937-040b8e1fd5b6',
  'resistance-band': '1598971639058-fab3c3109a00', 'weight-set': '1534438327276-14e5300c3a48', 'running-shorts': '1506629082955-511b1aa562c8',
  'sports-bottle': '1523362628745-0c100150b504', 'yoga-block': '1591291621164-2c6367723315', 'exercise-mat': '1518611012118-696072aa579a',
  'dumbbell-set': '1584735935682-2f2b69dff9d2', 'sports-cap': '1588850561407-ed78c282e89b', 'weight-l-belt': '1517963879433-6ad2b056d712',
  shampoo: '1556228578-8c89e6adf883', conditioner: '1535585209827-a15fcdbc4c2d', 'face-cream': '1556228720-195a672e8a03',
  perfume: '1541643600914-78b084683601', 'makeup-set': '1596462502278-27bfdc403348', razor: '1621607512214-68297480165e',
  'body-lotion': '1608248597279-f99d160bfcbc', 'hair-oil': '1608248543803-ba4f8c70ae0b', deodorant: '1619451334792-150fd785ee74',
  toothbrush: '1607613009820-a29f7bb81c04', 'skincare-set': '1570172619644-dfd03ed5d881', 'nail-polish': '1522337660859-02fbefca4702',
  'cotton-swabs': '1583947215259-38e31be8751f', 'bath-towel': '1620916566398-39f1143ab7be', slippers: '1603487742131-4160ec999306',
  'action-figure': '1608889175123-8ee362201f81', 'board-game': '1610890716171-6b1bb98ffd09', doll: '1559454403-b8fb88521f11',
  puzzle: '1611996575749-79a3a250f948', 'lego-set': '1585366119957-e9730b6d0f60', 'remote-car': '1594787318286-3d835c1d207f',
  'stuffed-animal': '1559715745-e1b33a271c8f', 'building-blocks': '1587654780291-39c9404d746b',
  novel: '1544947950-fa07a98d237f', textbook: '1497633762265-9d179a990aa6', comic: '1612036782180-6f0b6cd846fe',
  magazine: '1504052434569-70ad5836ab65', journal: '1531346878377-a5be20888e57',
  'car-mat': '1583121274602-3e2820c69888', 'phone-holder': '1583267746897-2cf415887172', cleaner: '1527515637462-cff94eecc1ac',
  coffee: '1447933601403-0c6688de566e', tea: '1564890369478-c89ca6d9cde9',
};

// Guaranteed-reachable photo per category, used when a keyword has no mapping.
const CATEGORY_IDS = {
  tech: '1498049794561-7780e7231661', style: '1445205170230-053b83016050', home: '1586023492125-27b2c045efd7',
  travel: '1571019613454-1cb2f99b2d8b', toys: '1558060370-d644479cb6f7', books: '1512820790803-83ca734da794',
  automotive: '1492144534655-ae79c964c9d7', groceries: '1542838132-92c53300491e',
};

// Variant suffixes (-2, -3) share the base keyword's photo.
const baseKeyword = name => String(name).replace(/-\d+$/, '');
// Different crop focus per gallery slot so the 3 images are not byte-identical.
const CROPS = ['entropy', 'edges', 'faces'];
const unsplashSrc = (id, index = 0) =>
  `https://images.unsplash.com/photo-${id}?w=600&h=600&fit=crop&crop=${CROPS[index % CROPS.length]}&q=80`;
const photoIdFor = item => IMAGE_IDS[baseKeyword(item.image)] || CATEGORY_IDS[item.category] || CATEGORY_IDS.tech;

const rawCatalogue = [
  // TECH (id: 1-15)
  {id: 1, image: 'headphones', images: ['headphones1', 'headphones2', 'headphones3'], category: 'tech', price: 39, badge: '20% off', badgeColor: 'var(--color-accent)'},
  {id: 2, image: 'smartphone', images: ['smartphone1', 'smartphone2', 'smartphone3'], category: 'tech', price: 199, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 3, image: 'laptop', images: ['laptop1', 'laptop2', 'laptop3'], category: 'tech', price: 799, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 4, image: 'tablet', images: ['tablet1', 'tablet2', 'tablet3'], category: 'tech', price: 329, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 5, image: 'watch', images: ['watch1', 'watch2', 'watch3'], category: 'tech', price: 79, badge: 'Popular', badgeColor: 'var(--color-accent-2)'},
  {id: 6, image: 'camera', images: ['camera1', 'camera2', 'camera3'], category: 'tech', price: 279, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 7, image: 'headphones', images: ['headphones1', 'headphones2', 'headphones3'], category: 'tech', price: 59, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 8, image: 'speaker', images: ['speaker1', 'speaker2', 'speaker3'], category: 'tech', price: 129, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 9, image: 'keyboard', images: ['keyboard1', 'keyboard2', 'keyboard3'], category: 'tech', price: 49, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 10, image: 'mouse', images: ['mouse1', 'mouse2', 'mouse3'], category: 'tech', price: 29, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 11, image: 'monitor', images: ['monitor1', 'monitor2', 'monitor3'], category: 'tech', price: 249, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 12, image: 'webcam', images: ['webcam1', 'webcam2', 'webcam3'], category: 'tech', price: 59, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 13, image: 'router', images: ['router1', 'router2', 'router3'], category: 'tech', price: 89, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 14, image: 'headset', images: ['headset1', 'headset2', 'headset3'], category: 'tech', price: 119, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 15, image: 'speaker', images: ['speaker1', 'speaker2', 'speaker3'], category: 'tech', price: 89, badge: 'Popular', badgeColor: 'var(--color-accent)'},
  // FASHION & CLOTHING (id: 16-30)
  {id: 16, image: 'jacket', images: ['jacket1', 'jacket2', 'jacket3'], category: 'style', price: 79, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 17, image: 'dress', images: ['dress1', 'dress2', 'dress3'], category: 'style', price: 49, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 18, image: 'shoes', images: ['shoes1', 'shoes2', 'shoes3'], category: 'style', price: 65, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 19, image: 'sneakers', images: ['sneakers1', 'sneakers2', 'sneakers3'], category: 'style', price: 85, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 20, image: 'hat', images: ['hat1', 'hat2', 'hat3'], category: 'style', price: 25, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 21, image: 'tshirt', images: ['tshirt1', 'tshirt2', 'tshirt3'], category: 'style', price: 19, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 22, image: 'jeans', images: ['jeans1', 'jeans2', 'jeans3'], category: 'style', price: 55, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 23, image: 'backpack', images: ['backpack1', 'backpack2', 'backpack3'], category: 'style', price: 38, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 24, image: 'sunglasses', images: ['sunglasses1', 'sunglasses2', 'sunglasses3'], category: 'style', price: 32, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 25, image: 'watch', images: ['watch1', 'watch2', 'watch3'], category: 'style', price: 129, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 26, image: 'belt', images: ['belt1', 'belt2', 'belt3'], category: 'style', price: 35, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 27, image: 'scarf', images: ['scarf1', 'scarf2', 'scarf3'], category: 'style', price: 22, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 28, image: 'gloves', images: ['gloves1', 'gloves2', 'gloves3'], category: 'style', price: 28, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  {id: 29, image: 'boots', images: ['boots1', 'boots2', 'boots3'], category: 'style', price: 110, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 30, image: 'purse', images: ['purse1', 'purse2', 'purse3'], category: 'style', price: 45, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  // HOME & LIVING (id: 31-45)
  {id: 31, image: 'lamp', images: ['lamp1', 'lamp2', 'lamp3'], category: 'home', price: 29, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 32, image: 'rug', images: ['rug1', 'rug2', 'rug3'], category: 'home', price: 45, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 33, image: 'candle', images: ['candle1', 'candle2', 'candle3'], category: 'home', price: 15, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 34, image: 'vase', images: ['vase1', 'vase2', 'vase3'], category: 'home', price: 35, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 35, image: 'picture', images: ['picture1', 'picture2', 'picture3'], category: 'home', price: 65, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 36, image: 'throw-pillow', images: ['throw-pillow1', 'throw-pillow2', 'throw-pillow3'], category: 'home', price: 29, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 37, image: 'curtain', images: ['curtain1', 'curtain2', 'curtain3'], category: 'home', price: 55, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 38, image: 'bed-sheets', images: ['bed-sheets1', 'bed-sheets2', 'bed-sheets3'], category: 'home', price: 75, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 39, image: 'blanket', images: ['blanket1', 'blanket2', 'blanket3'], category: 'home', price: 49, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 40, image: 'mirror', images: ['mirror1', 'mirror2', 'mirror3'], category: 'home', price: 89, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 41, image: 'clock', images: ['clock1', 'clock2', 'clock3'], category: 'home', price: 35, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 42, image: 'plant', images: ['plant1', 'plant2', 'plant3'], category: 'home', price: 32, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 43, image: 'storage', images: ['storage1', 'storage2', 'storage3'], category: 'home', price: 55, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 44, image: 'lamp', images: ['lamp1', 'lamp2', 'lamp3'], category: 'home', price: 69, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 45, image: 'decor', images: ['decor1', 'decor2', 'decor3'], category: 'home', price: 45, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  // SPORTS & OUTDOORS (id: 46-60)
  {id: 46, image: 'yoga-mat', images: ['yoga-mat1', 'yoga-mat2', 'yoga-mat3'], category: 'travel', price: 35, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 47, image: 'dumbbell', images: ['dumbbell1', 'dumbbell2', 'dumbbell3'], category: 'travel', price: 45, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 48, image: 'running-shoes', images: ['running-shoes1', 'running-shoes2', 'running-shoes3'], category: 'travel', price: 95, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 49, image: 'water-bottle', images: ['water-bottle1', 'water-bottle2', 'water-bottle3'], category: 'travel', price: 25, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 50, image: 'gym-bag', images: ['gym-bag1', 'gym-bag2', 'gym-bag3'], category: 'travel', price: 65, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 51, image: 'fitness-tracker', images: ['fitness-tracker1', 'fitness-tracker2', 'fitness-tracker3'], category: 'travel', price: 129, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 52, image: 'resistance-band', images: ['resistance-band1', 'resistance-band2', 'resistance-band3'], category: 'travel', price: 19, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 53, image: 'weight-set', images: ['weight-set1', 'weight-set2', 'weight-set3'], category: 'travel', price: 299, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 54, image: 'running-shorts', images: ['running-shorts1', 'running-shorts2', 'running-shorts3'], category: 'travel', price: 35, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 55, image: 'sports-bottle', images: ['sports-bottle1', 'sports-bottle2', 'sports-bottle3'], category: 'travel', price: 22, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 56, image: 'yoga-block', images: ['yoga-block1', 'yoga-block2', 'yoga-block3'], category: 'travel', price: 15, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 57, image: 'exercise-mat', images: ['exercise-mat1', 'exercise-mat2', 'exercise-mat3'], category: 'travel', price: 45, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  {id: 58, image: 'dumbbell-set', images: ['dumbbell-set1', 'dumbbell-set2', 'dumbbell-set3'], category: 'travel', price: 199, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 59, image: 'sports-cap', images: ['sports-cap1', 'sports-cap2', 'sports-cap3'], category: 'travel', price: 25, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 60, image: 'weight-l-belt', images: ['weight-l-belt1', 'weight-l-belt2', 'weight-l-belt3'], category: 'travel', price: 45, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  // BEAUTY & PERSONAL CARE (id: 61-75)
  {id: 61, image: 'shampoo', images: ['shampoo1', 'shampoo2', 'shampoo3'], category: 'style', price: 18, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 62, image: 'conditioner', images: ['conditioner1', 'conditioner2', 'conditioner3'], category: 'style', price: 22, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 63, image: 'face-cream', images: ['face-cream1', 'face-cream2', 'face-cream3'], category: 'style', price: 35, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 64, image: 'perfume', images: ['perfume1', 'perfume2', 'perfume3'], category: 'style', price: 65, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 65, image: 'makeup-set', images: ['makeup-set1', 'makeup-set2', 'makeup-set3'], category: 'style', price: 55, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 66, image: 'razor', images: ['razor1', 'razor2', 'razor3'], category: 'style', price: 25, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 67, image: 'body-lotion', images: ['body-lotion1', 'body-lotion2', 'body-lotion3'], category: 'style', price: 32, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 68, image: 'hair-oil', images: ['hair-oil1', 'hair-oil2', 'hair-oil3'], category: 'style', price: 28, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  {id: 69, image: 'deodorant', images: ['deodorant1', 'deodorant2', 'deodorant3'], category: 'style', price: 15, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 70, image: 'toothbrush', images: ['toothbrush1', 'toothbrush2', 'toothbrush3'], category: 'style', price: 12, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 71, image: 'skincare-set', images: ['skincare-set1', 'skincare-set2', 'skincare-set3'], category: 'style', price: 89, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 72, image: 'nail-polish', images: ['nail-polish1', 'nail-polish2', 'nail-polish3'], category: 'style', price: 18, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 73, image: 'cotton-swabs', images: ['cotton-swabs1', 'cotton-swabs2', 'cotton-swabs3'], category: 'style', price: 8, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 74, image: 'bath-towel', images: ['bath-towel1', 'bath-towel2', 'bath-towel3'], category: 'style', price: 35, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 75, image: 'slippers', images: ['slippers1', 'slippers2', 'slippers3'], category: 'style', price: 25, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  // TOYS & GAMES (id: 76-90)
  {id: 76, image: 'action-figure', images: ['action-figure1', 'action-figure2', 'action-figure3'], category: 'toys', price: 29, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 77, image: 'board-game', images: ['board-game1', 'board-game2', 'board-game3'], category: 'toys', price: 45, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 78, image: 'doll', images: ['doll1', 'doll2', 'doll3'], category: 'toys', price: 35, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 79, image: 'puzzle', images: ['puzzle1', 'puzzle2', 'puzzle3'], category: 'toys', price: 18, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 80, image: 'lego-set', images: ['lego-set1', 'lego-set2', 'lego-set3'], category: 'toys', price: 129, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 81, image: 'remote-car', images: ['remote-car1', 'remote-car2', 'remote-car3'], category: 'toys', price: 75, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 82, image: 'stuffed-animal', images: ['stuffed-animal1', 'stuffed-animal2', 'stuffed-animal3'], category: 'toys', price: 32, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 83, image: 'building-blocks', images: ['building-blocks1', 'building-blocks2', 'building-blocks3'], category: 'toys', price: 55, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 84, image: 'board-game-2', images: ['board-game-21', 'board-game-22', 'board-game-23'], category: 'toys', price: 42, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 85, image: 'puzzle-2', images: ['puzzle-21', 'puzzle-22', 'puzzle-23'], category: 'toys', price: 25, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 86, image: 'doll-2', images: ['doll-21', 'doll-22', 'doll-23'], category: 'toys', price: 48, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  {id: 87, image: 'action-figure-2', images: ['action-figure-21', 'action-figure-22', 'action-figure-23'], category: 'toys', price: 38, badge: 'Best seller', badgeColor: 'var(--color-accent)'},
  {id: 88, image: 'remote-car-2', images: ['remote-car-21', 'remote-car-22', 'remote-car-23'], category: 'toys', price: 89, badge: 'New', badgeColor: 'var(--color-accent-2)'},
  {id: 89, image: 'board-game-3', images: ['board-game-31', 'board-game-32', 'board-game-33'], category: 'toys', price: 55, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  {id: 90, image: 'puzzle-3', images: ['puzzle-31', 'puzzle-32', 'puzzle-33'], category: 'toys', price: 32, badge: 'Top rated', badgeColor: 'var(--color-accent-2)'},
  // BOOKS (id: 91-95)
  {id: 91, image: 'novel', images: ['novel1', 'novel2', 'novel3'], category: 'books', price: 15, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 92, image: 'textbook', images: ['textbook1', 'textbook2', 'textbook3'], category: 'books', price: 45, badge: 'New', badgeColor: 'var(--color-accent)'},
  {id: 93, image: 'comic', images: ['comic1', 'comic2', 'comic3'], category: 'books', price: 12, badge: 'Sale', badgeColor: 'var(--color-accent-2)'},
  {id: 94, image: 'magazine', images: ['magazine1', 'magazine2', 'magazine3'], category: 'books', price: 8, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 95, image: 'journal', images: ['journal1', 'journal2', 'journal3'], category: 'books', price: 20, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  // AUTOMOTIVE (id: 96-98)
  {id: 96, image: 'car-mat', images: ['car-mat1', 'car-mat2', 'car-mat3'], category: 'automotive', price: 45, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 97, image: 'phone-holder', images: ['phone-holder1', 'phone-holder2', 'phone-holder3'], category: 'automotive', price: 35, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
  {id: 98, image: 'cleaner', images: ['cleaner1', 'cleaner2', 'cleaner3'], category: 'automotive', price: 25, badge: 'Sale', badgeColor: 'var(--color-accent)'},
  // GROCERIES (id: 99-100)
  {id: 99, image: 'coffee', images: ['coffee1', 'coffee2', 'coffee3'], category: 'groceries', price: 25, badge: 'Top rated', badgeColor: 'var(--color-accent)'},
  {id: 100, image: 'tea', images: ['tea1', 'tea2', 'tea3'], category: 'groceries', price: 18, badge: 'Best seller', badgeColor: 'var(--color-accent-2)'},
];

// Attach a `photos` array. Original products use their real local photo; all
// others use a subject-matching Unsplash photo, so the image always fits the
// product and no image is ever broken on the live site.
export const catalogue = rawCatalogue.map(item => {
  const images = item.images || [item.image];
  const id = photoIdFor(item);
  const photos = images.map((img, i) =>
    LOCAL_IMAGES.has(item.image) ? null : unsplashSrc(id, i)
  );
  return {...item, images, photos};
});

/** Resolve a product image URL by index (local asset or matching stock photo). */
export const photoSrc = (item, index = 0) => {
  if (!item) return '';
  if (LOCAL_IMAGES.has(item.image)) return asset(`${item.image}.jpg`);
  if (item.photos && item.photos[index]) return item.photos[index];
  return unsplashSrc(photoIdFor(item), index);
};

// Offline-safe fallback: a self-contained SVG data URI (works under any CSP that
// allows `data:`). Used as an <img onError> handler when a stock photo can't load.
const PLACEHOLDER_COLORS = ['#f4a26133', '#e7625622', '#8ab17d33', '#2a9d8f22', '#e9c46a33', '#6d597a33'];
export function placeholder(label = 'NovaShop') {
  const text = String(label).slice(0, 22).replace(/[<&>]/g, ' ');
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  const bg = PLACEHOLDER_COLORS[hash % PLACEHOLDER_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#f2efe9"/><rect width="600" height="600" fill="${bg}"/><text x="300" y="305" font-family="system-ui,sans-serif" font-size="34" font-weight="600" fill="#6b625a" text-anchor="middle" dominant-baseline="middle">${text}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const categories = ['all', 'tech', 'style', 'home', 'travel', 'toys', 'books', 'automotive', 'groceries'];

export const byId = id => catalogue.find(item => item.id === Number(id));

export const money = (amount, lang) => new Intl.NumberFormat(lang, {style: 'currency', currency: 'EUR'}).format(amount);

/** Pages the simulated browser renders itself; anything else is fetched raw. */
export function parseRoute(path) {
  const url = new URL(path, 'http://novashop.lab');
  const product = url.pathname.match(/^\/product\/(\d+)\/?$/);
  if (url.pathname === '/') return {page: 'home'};
  if (url.pathname === '/products') return {page: 'category', category: url.searchParams.get('category') ?? 'tech'};
  if (url.pathname === '/login') return {page: 'login'};
  if (url.pathname === '/admin' || url.pathname === '/admin/vault') return {page: 'admin'};
  if (product) return {page: 'product', id: Number(product[1])};
  return {page: 'raw', path: url.pathname + url.search};
}

/** Raw requests must stay inside the lab (relative path, no scheme). */
export const isLabPath = path => path.startsWith('/') && !path.startsWith('//') && !path.includes('://') && !path.includes('\\');
