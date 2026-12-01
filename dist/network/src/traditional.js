// Traditional forms used by the Chinese teaching interface.
const simplified = "万与两个为习从会体侧关内写决准减几别务动单参变号响图圆场块处复头学实对寻导层带应开张强当录扫报择损换据数断时显暂机权条来标样检横没测滚点状犹献现画着确种积稳竖笔简紧线练组细经结络维缩网脸节蓝见观视计认让训记讲设识试请读课调负贡败跃转轮载较输边过运还这远连迹选错长问间阅阶随隐顶项预题颜馈验";
const forms = "萬與兩個為習從會體側關內寫決準減幾別務動單參變號響圖圓場塊處復頭學實對尋導層帶應開張強當錄掃報擇損換據數斷時顯暫機權條來標樣檢橫沒測滾點狀猶獻現畫著確種積穩豎筆簡緊線練組細經結絡維縮網臉節藍見觀視計認讓訓記講設識試請讀課調負貢敗躍轉輪載較輸邊過運還這遠連跡選錯長問間閱階隨隱頂項預題顏饋驗";
const characters = new Map([...simplified].map((char, i) => [char, forms[i]]));

export function traditional(text) {
  return text.replace(/[\u4e00-\u9fff]/g, char => characters.get(char) ?? char);
}
