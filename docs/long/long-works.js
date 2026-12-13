// ひとよみ長編（Web公開版）データ — 作品が決まり次第ここへ追加する（手動管理）
// 構造: { id, title, genre, synopsis, adaptationNote, chapters: [{ title, body }] }
//   id: URLパラメータ用の一意な英字ID（例 "long-001"）
//   genre: ジャンル名（表示文字列）
//   synopsis: あらすじ
//   adaptationNote: 将来のマンガ化・アニメ化を見据えたメモ（任意。空なら表示しない）
//   chapters: 章の配列。body は空行区切りで段落になる
const LONG_WORKS = [];
