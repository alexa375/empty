export type ImageCrop = {
  x: number;      // 0-100, top-left x as % of image natural width
  y: number;      // 0-100, top-left y as % of image natural height
  width: number;  // 0-100, crop width as % of image natural width
  height: number; // 0-100, crop height as % of image natural height
  // Original image pixel dims, kept so consumers can compute crop pixel aspect
  naturalWidth?: number;
  naturalHeight?: number;
};

export type Track = {
  id: string;
  videoId: string;
  title: string;
  addedAt: number;
  durationSec?: number;
  characterId?: string;
};

export type Character = {
  id: string;
  name: string;
  color?: string;
  createdAt: number;
  imageUrl?: string;
  imageCrop?: ImageCrop;
};

export type Skill = {
  id: string;
  name: string;
  color?: string;
  createdAt: number;
  imageUrl?: string;
  imageCrop?: ImageCrop;
};

export type Tag = {
  id: string;
  skillId: string;
  name: string;
  createdAt: number;
  imageUrl?: string;
  imageCrop?: ImageCrop;
};

export type Comment = {
  id: string;
  videoId: string;
  timeSec: number;
  text: string;
  createdAt: number;
  tagIds?: string[];
};

export type Mashup = {
  id: string;
  leftTrackId: string;
  leftStartSec: number;
  leftEndSec: number;
  rightTrackId: string;
  rightStartSec: number;
  rightEndSec: number;
  createdAt: number;
};
