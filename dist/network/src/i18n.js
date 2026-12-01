// Each row starts with the source label, followed by en, ja, ko, tr, es and vi.
import { CHAPTERS, TOUR } from "./chapters.js";
import { traditional } from "./traditional.js";

export const languages = {
  "zh-CN": "简体中文", "zh-Hant": "繁體中文", ja: "日本語", ko: "한국어",
  tr: "Türkçe", es: "Español", vi: "Tiếng Việt", en: "English",
};
const columns = ["en", "ja", "ko", "tr", "es", "vi"];
const phrases = new Map();
function addRows(table) {
  for (const line of table.trim().split("\n")) {
    const [key, ...translations] = line.split("|");
    phrases.set(key, translations);
  }
}

addRows(`
返回课程|Back to course|コースに戻る|강좌로 돌아가기|Derse dön|Volver al curso|Quay lại khóa học
无法启动三维场景|The 3D scene could not start|3D画面を起動できません|3D 화면을 시작할 수 없습니다|3B sahne başlatılamadı|No se pudo iniciar la escena 3D|Không thể mở cảnh 3D
请在浏览器设置中启用图形加速，再重新加载实验。|Enable graphics acceleration in the browser, then reload the experiment.|ブラウザのグラフィックアクセラレーションを有効にして再読み込みしてください。|브라우저에서 그래픽 가속을 켜고 다시 로드하세요.|Tarayıcıda grafik hızlandırmayı açıp deneyi yeniden yükleyin.|Activa la aceleración gráfica del navegador y recarga el experimento.|Bật tăng tốc đồ họa trong trình duyệt rồi tải lại thí nghiệm.
数据加载失败|Data could not be loaded|データの読み込みに失敗しました|데이터를 불러올 수 없습니다|Veriler yüklenemedi|No se pudieron cargar los datos|Không tải được dữ liệu
请检查 data 目录中的 mnist.bin、mlp.bin 和 cnn.bin 文件，再重新加载实验。|Check mnist.bin, mlp.bin and cnn.bin in the data folder, then reload.|data フォルダー内の mnist.bin、mlp.bin、cnn.bin を確認して再読み込みしてください。|data 폴더의 mnist.bin, mlp.bin, cnn.bin을 확인하고 다시 로드하세요.|data klasöründeki mnist.bin, mlp.bin ve cnn.bin dosyalarını kontrol edip yeniden yükleyin.|Comprueba mnist.bin, mlp.bin y cnn.bin en la carpeta data y vuelve a cargar.|Kiểm tra mnist.bin, mlp.bin và cnn.bin trong thư mục data rồi tải lại.
重新加载|Reload|再読み込み|다시 로드|Yeniden yükle|Recargar|Tải lại
语言|Language|言語|언어|Dil|Idioma|Ngôn ngữ
引导|Guide|ガイド|안내|Rehber|Guía|Hướng dẫn
课堂模式|Classroom mode|授業モード|수업 모드|Sınıf modu|Modo aula|Chế độ lớp học
讲解|Explanation|解説|설명|Açıklama|Explicación|Giải thích
展开|Expand|開く|펼치기|Aç|Abrir|Mở rộng
选择章节|Choose chapter|章を選択|단원 선택|Bölüm seç|Elegir capítulo|Chọn chương
实验章节|Chapters|各章|단원|Bölümler|Capítulos|Các chương
实验面板|Experiment controls|実験パネル|실험 패널|Deney paneli|Panel del experimento|Bảng thí nghiệm
三维神经网络实验场景|3D neural network|3Dニューラルネットワーク|3D 신경망|3B sinir ağı|Red neuronal 3D|Mạng nơ-ron 3D
上一章|Previous chapter|前の章|이전 단원|Önceki bölüm|Capítulo anterior|Chương trước
下一章|Next chapter|次の章|다음 단원|Sonraki bölüm|Capítulo siguiente|Chương sau
上一步|Back|戻る|이전|Geri|Atrás|Quay lại
下一步|Next|次へ|다음|İleri|Siguiente|Tiếp theo
开始吧|Start exploring|始める|시작하기|Başla|Empezar|Bắt đầu
跳过引导|Skip guide|ガイドを終了|안내 건너뛰기|Rehberi geç|Saltar guía|Bỏ qua
手写数字输入板|Handwriting pad|手書きパッド|손글씨 입력판|Çizim alanı|Panel de escritura|Bảng viết tay
在这里写一个数字|Write a digit here|数字をひとつ書く|여기에 숫자를 쓰세요|Buraya bir rakam yazın|Escribe un dígito aquí|Viết một chữ số ở đây
清空|Clear|消去|지우기|Temizle|Borrar|Xóa
随机样本|Random sample|ランダムな例|무작위 표본|Rastgele örnek|Muestra aleatoria|Mẫu ngẫu nhiên
图像就是数字|Pixels are numbers|画像は数の集まり|이미지는 숫자다|Pikseller sayıdır|Los píxeles son números|Ảnh là những con số
一个神经元|One neuron|ひとつのニューロン|하나의 뉴런|Tek bir nöron|Una neurona|Một nơ-ron
多层网络|Multilayer network|多層ネットワーク|다층 신경망|Çok katmanlı ağ|Red multicapa|Mạng nhiều lớp
现场训练|Live training|その場で学習|실시간 학습|Canlı eğitim|Entrenamiento en vivo|Huấn luyện trực tiếp
卷积网络|Convolutional network|畳み込みネットワーク|합성곱 신경망|Evrişimli ağ|Red convolucional|Mạng tích chập
AI 也会犯错|Where AI goes wrong|AIも間違える|AI도 틀린다|Yapay zekâ da yanılır|La IA se equivoca|AI cũng mắc lỗi
输入|Inputs|入力|입력|Girdi|Entradas|Đầu vào
分辨率|Resolution|解像度|해상도|Çözünürlük|Resolución|Độ phân giải
有笔迹的像素|Ink pixels|筆跡の画素数|획이 있는 픽셀|Mürekkepli piksel|Píxeles con tinta|Điểm ảnh có nét
输出 a|Output a|出力 a|출력 a|Çıktı a|Salida a|Đầu ra a
加权和 Σwx|Weighted sum Σwx|重み付き和 Σwx|가중합 Σwx|Ağırlıklı toplam Σwx|Suma ponderada Σwx|Tổng có trọng số Σwx
画笔|Brush|ブラシ|브러시|Fırça|Pincel|Cọ
正权重|Positive|正の重み|양의 가중치|Pozitif|Positivo|Dương
负权重|Negative|負の重み|음의 가중치|Negatif|Negativo|Âm
擦除|Erase|消しゴム|지우개|Silgi|Goma|Tẩy
偏置 b|Bias b|バイアス b|편향 b|Sapma b|Sesgo b|Độ chệch b
激活函数|Activation|活性化関数|활성화 함수|Aktivasyon|Activación|Hàm kích hoạt
阶跃|Step|ステップ|계단|Basamak|Escalón|Bậc thang
选一支画笔，然后在地上的方块上拖动。|Select a brush, then drag across the input tiles.|ブラシを選び、入力のマスをなぞります。|브러시를 골라 입력 칸 위로 드래그하세요.|Bir fırça seçip giriş karelerinin üzerinde sürükleyin.|Elige un pincel y arrastra sobre las celdas.|Chọn cọ rồi kéo trên các ô đầu vào.
识别结果|Prediction|認識結果|예측|Tahmin|Predicción|Dự đoán
置信度|Confidence|確信度|신뢰도|Güven|Confianza|Độ tin cậy
参数|Parameters|パラメーター|매개변수|Parametre|Parámetros|Tham số
连线数量|Connections|接続数|연결 수|Bağlantılar|Conexiones|Số kết nối
已看样本|Samples seen|学習した例|학습한 표본|Görülen örnek|Muestras vistas|Số mẫu đã học
训练准确率|Training accuracy|学習正解率|학습 정확도|Eğitim doğruluğu|Acierto en entrenamiento|Độ chính xác huấn luyện
测试准确率|Test accuracy|テスト正解率|테스트 정확도|Test doğruluğu|Acierto en prueba|Độ chính xác kiểm thử
训练速度|Training speed|学習速度|학습 속도|Eğitim hızı|Velocidad|Tốc độ huấn luyện
学习率|Learning rate|学習率|학습률|Öğrenme oranı|Tasa de aprendizaje|Tốc độ học
暂停|Pause|一時停止|일시 정지|Duraklat|Pausar|Tạm dừng
开始训练|Start training|学習開始|학습 시작|Eğitimi başlat|Iniciar entrenamiento|Bắt đầu huấn luyện
重置权重|Reset weights|重みを初期化|가중치 초기화|Ağırlıkları sıfırla|Reiniciar pesos|Đặt lại trọng số
扫描速度|Scan speed|走査速度|스캔 속도|Tarama hızı|Velocidad de barrido|Tốc độ quét
网络|Network|ネットワーク|신경망|Ağ|Red|Mạng
旋转|Rotation|回転|회전|Döndürme|Rotación|Xoay
平移|Shift|移動|이동|Kaydırma|Traslación|Dịch chuyển
噪点|Noise|ノイズ|잡음|Gürültü|Ruido|Nhiễu
损失|Loss|損失|손실|Kayıp|Pérdida|Hàm mất mát
准确率|Accuracy|正解率|정확도|Doğruluk|Aciertos|Độ chính xác
上一个|Previous|前へ|이전|Önceki|Anterior|Trước
下一个|Next|次へ|다음|Sonraki|Siguiente|Sau
神经元|Neuron|ニューロン|뉴런|Nöron|Neurona|Nơ-ron
784 个输入|784 inputs|784 個の入力|입력 784개|784 girdi|784 entradas|784 đầu vào
手写数据：MNIST（LeCun、Cortes、Burges），CC BY-SA 3.0|Handwriting: MNIST (LeCun, Cortes, Burges), CC BY-SA 3.0|手書きデータ：MNIST（LeCun, Cortes, Burges）、CC BY-SA 3.0|손글씨: MNIST (LeCun, Cortes, Burges), CC BY-SA 3.0|El yazısı: MNIST (LeCun, Cortes, Burges), CC BY-SA 3.0|Datos: MNIST (LeCun, Cortes, Burges), CC BY-SA 3.0|Dữ liệu: MNIST (LeCun, Cortes, Burges), CC BY-SA 3.0
参考实验作者：WY|Reference lab by WY|参考実験の作者：WY|참고 실험 제작: WY|Kaynak deney: WY|Experimento de referencia: WY|Tác giả thí nghiệm gốc: WY
问题反馈|Feedback|フィードバック|의견 보내기|Geri bildirim|Comentarios|Phản hồi
参考实验|Reference lab|参考実験|참고 실험|Kaynak deney|Experimento de referencia|Thí nghiệm gốc
前往参考实验反馈|Feedback on the reference lab|参考実験のフィードバック|참고 실험에 의견 보내기|Kaynak deneye geri bildirim|Comentarios sobre el experimento original|Phản hồi cho thí nghiệm gốc
看预处理|Show preprocessing|前処理を見る|전처리 보기|Ön işlemeyi göster|Ver preprocesamiento|Xem tiền xử lý
换一个真人手写样本|Try a handwritten sample|手書き例を切り替え|다른 손글씨 보기|Bir el yazısı örneği seç|Ver otra muestra manuscrita|Đổi mẫu viết tay
竖线探测器|Vertical-line detector|縦線検出器|세로선 검출기|Dikey çizgi algılayıcı|Detector de línea vertical|Bộ dò nét dọc
试一个 1|Try a 1|1 を試す|1로 시험|1 dene|Probar un 1|Thử số 1
试一个 0|Try a 0|0 を試す|0으로 시험|0 dene|Probar un 0|Thử số 0
清空权重|Clear weights|重みを消去|가중치 지우기|Ağırlıkları temizle|Borrar pesos|Xóa trọng số
换一个样本|Another sample|別の例|다른 표본|Başka örnek|Otra muestra|Đổi mẫu
看最活跃的神经元|Most active neuron|最も活発なニューロン|가장 활성화된 뉴런|En etkin nöron|Neurona más activa|Nơ-ron hoạt động mạnh nhất
重放信号|Replay signal|信号を再生|신호 재생|Sinyali oynat|Repetir señal|Phát lại tín hiệu
开始 / 暂停训练|Start / pause training|学習開始・一時停止|학습 시작 / 정지|Eğitimi başlat / duraklat|Iniciar / pausar|Bắt đầu / tạm dừng
学习率调到很大|Try a large learning rate|学習率を上げる|큰 학습률 시험|Büyük öğrenme oranı dene|Probar una tasa alta|Thử tốc độ học lớn
重置为随机权重|Reset to random weights|ランダムに初期化|무작위 가중치로 초기화|Rastgele ağırlıklara dön|Restablecer pesos aleatorios|Đặt lại trọng số ngẫu nhiên
扫描动画|Scan animation|走査アニメーション|스캔 애니메이션|Tarama animasyonu|Animar barrido|Hoạt ảnh quét
看第一层卷积核|First-layer kernels|第1層のカーネル|첫 층의 커널|İlk katman filtreleri|Filtros de la primera capa|Bộ lọc lớp đầu
看它认错的数字|Browse mistakes|誤認識した例|오인식 사례|Hataları incele|Ver errores|Xem mẫu nhận sai
旋转 90°|Rotate 90°|90° 回転|90° 회전|90° döndür|Girar 90°|Xoay 90°
挪到角落|Shift to corner|隅に移す|모서리로 이동|Köşeye taşı|Mover al rincón|Dịch vào góc
恢复原样|Restore original|元に戻す|원본 복구|Aslına döndür|Restaurar original|Khôi phục
`);

function addCopy(sources, table) {
  const rows = table.trim().split("\n");
  sources.forEach((source, i) => phrases.set(source, rows[i].split("|")));
}

addCopy(CHAPTERS.flatMap(c => c.lesson), `
Draw a digit on the pad. Each of the 28 × 28 pixels has a brightness from 0 to 1. Brighter pixels form taller columns.|数字を書くと28×28画素に変換されます。明るさは0から1で、明るい画素ほど柱が高くなります。|숫자를 쓰면 28×28 픽셀로 변환됩니다. 밝기는 0에서 1 사이이며 밝을수록 기둥이 높습니다.|Bir rakam çizin. 28 × 28 pikselin her birinin parlaklığı 0 ile 1 arasındadır. Parlak pikseller daha uzun sütunlar oluşturur.|Dibuja un dígito. Cada uno de los 28 × 28 píxeles tiene un brillo entre 0 y 1. Los más claros forman columnas más altas.|Viết một chữ số. Mỗi điểm trong ảnh 28 × 28 có độ sáng từ 0 đến 1. Điểm càng sáng, cột càng cao.
For the network, the picture is a list of 784 numbers. Recognition starts with arithmetic on those numbers.|ネットワークにとって画像は784個の数です。認識はそれらの計算から始まります。|신경망에서 그림은 숫자 784개입니다. 이 숫자에 산술 연산을 적용해 인식합니다.|Ağ için resim 784 sayıdır. Rakam tanıma bu sayılarla yapılan işlemlere dayanır.|Para la red, la imagen es una lista de 784 números. Reconocerla consiste en hacer cálculos con ellos.|Với mạng, ảnh là 784 con số. Nhận dạng bắt đầu bằng phép tính trên các số đó.
Preprocessing crops the ink, fits it inside a 20 × 20 box, then centers its mass on the grid. MNIST handwriting is prepared this way.|前処理で筆跡を切り取り、20×20以内に縮小し、重心を中央に合わせます。MNISTの数字も同じ形式です。|획을 잘라 20×20 안에 맞추고 무게중심을 격자 가운데에 놓습니다. MNIST 손글씨도 이렇게 정리됩니다.|Ön işleme çizimi kırpar, 20 × 20 alana sığdırır ve ağırlık merkezini ortalar. MNIST de böyle hazırlanır.|El preprocesamiento recorta el trazo, lo ajusta a 20 × 20 y centra su masa. Así se preparan los datos MNIST.|Tiền xử lý cắt lấy nét, thu vào khung 20 × 20 rồi đưa trọng tâm về giữa lưới như trong MNIST.
Multiply each pixel by its weight and add the products. Add the bias b to get z. The activation function turns z into the output a.|各画素に重みを掛けて合計し、バイアスbを加えるとzになります。活性化関数がzを出力aに変換します。|각 픽셀에 가중치를 곱해 더한 뒤 편향 b를 더하면 z가 됩니다. 활성화 함수가 z를 출력 a로 바꿉니다.|Her pikseli ağırlığıyla çarpıp toplayın. Sapma b eklenince z elde edilir. Aktivasyon fonksiyonu z değerini a çıktısına dönüştürür.|Multiplica cada píxel por su peso y suma los productos. Añade el sesgo b para obtener z. La función de activación transforma z en la salida a.|Nhân mỗi điểm ảnh với trọng số rồi cộng lại. Thêm độ chệch b để có z. Hàm kích hoạt biến z thành đầu ra a.
Tile height shows pixel brightness. Blue weights add evidence and orange weights subtract it. Brighter lines indicate larger contributions.|柱の高さは明るさ、色は重みです。青は加点、橙は減点。明るい線ほど寄与が大きくなります。|기둥 높이는 밝기입니다. 파란 가중치는 점수를 더하고 주황색은 뺍니다. 선이 밝을수록 기여가 큽니다.|Yükseklik parlaklığı gösterir. Mavi ağırlıklar puan ekler, turuncular çıkarır. Parlak çizgiler daha büyük katkılardır.|La altura indica el brillo. Los pesos azules suman y los naranjas restan. Las líneas brillantes indican mayor contribución.|Độ cao là độ sáng. Trọng số xanh cộng điểm, trọng số cam trừ điểm. Đường càng sáng, đóng góp càng lớn.
Choose a brush and paint a detector for 1. Try blue down the middle and orange on the sides, then test it on a 1 and a 0.|ブラシで1を検出する重みを描きましょう。中央を青、両側を橙に塗り、1と0で確かめます。|브러시로 1 검출기를 만드세요. 가운데는 파랗게, 양옆은 주황색으로 칠한 뒤 1과 0을 시험하세요.|1 için bir algılayıcı çizin. Ortayı maviye, yanları turuncuya boyayıp 1 ve 0 ile deneyin.|Diseña un detector de unos. Pinta el centro de azul y los lados de naranja. Pruébalo con un 1 y un 0.|Chọn cọ để tạo bộ dò số 1. Tô xanh ở giữa, cam ở hai bên rồi thử với số 1 và số 0.
The 784 inputs feed 32 neurons and then 16 more. Ten outputs represent the digits. Softmax converts their scores into probabilities.|784入力から32個、16個のニューロンを通り、10個の出力が得られます。Softmaxが各数字の確率を計算します。|입력 784개가 뉴런 32개와 16개를 통과합니다. 출력 10개의 점수를 소프트맥스로 확률로 바꿉니다.|784 girdi, 32 ve ardından 16 nörondan geçer. On çıktı rakamları temsil eder. Softmax puanları olasılığa dönüştürür.|Las 784 entradas pasan por capas de 32 y 16 neuronas. Las diez salidas representan los dígitos. Softmax convierte los puntajes en probabilidades.|784 đầu vào đi qua 32 rồi 16 nơ-ron. Mười đầu ra biểu thị các chữ số. Softmax đổi điểm thành xác suất.
Write a digit and follow the signal from left to right. The strongest contributions appear as blue supporting connections and orange opposing ones.|数字を書き、左から右へ流れる信号を追います。寄与の大きい接続を表示し、青は支持、橙は抑制を表します。|숫자를 쓰고 왼쪽에서 오른쪽으로 신호를 따라가세요. 강한 연결 중 파란색은 지지, 주황색은 억제입니다.|Bir rakam yazıp sinyali soldan sağa izleyin. Güçlü katkılar gösterilir: mavi destekler, turuncu azaltır.|Escribe un dígito y sigue la señal hacia la derecha. Las conexiones más fuertes aparecen en azul si suman y en naranja si restan.|Viết một số và theo dõi tín hiệu từ trái sang phải. Đóng góp lớn hiện màu xanh nếu ủng hộ và màu cam nếu phản đối.
Select a first-layer neuron to inspect its 784 learned weights as an image. Look for the stroke pattern it responds to.|第1層のニューロンを選ぶと、学習した784個の重みを画像として観察できます。反応する筆跡を探しましょう。|첫 층의 뉴런을 선택해 학습된 가중치 784개를 그림으로 보고 어떤 획에 반응하는지 살펴보세요.|İlk katmandaki bir nöronu seçip öğrendiği 784 ağırlığı resim olarak inceleyin. Hangi çizgiyi arıyor?|Selecciona una neurona de la primera capa y observa sus 784 pesos aprendidos como una imagen. ¿Qué trazo detecta?|Chọn nơ-ron lớp đầu để xem ảnh 784 trọng số đã học. Hãy tìm nét viết mà nó phản ứng.
This network starts with random weights. Train it on 3,000 labeled examples. After each guess, gradient descent adjusts the weights to reduce loss.|ランダムな重みから始め、正解付きの3,000例で学習します。予測のたびに勾配降下法で損失が減る方向へ重みを動かします。|무작위 가중치로 시작해 정답이 있는 3,000개 표본을 학습합니다. 예측할 때마다 경사 하강법으로 손실이 줄도록 가중치를 바꿉니다.|Bu ağ rastgele ağırlıklarla başlar. 3.000 etiketli örnekle eğitin. Her tahminden sonra gradyan inişi kaybı azaltacak şekilde ağırlıkları değiştirir.|La red empieza con pesos aleatorios. Entrénala con 3.000 ejemplos etiquetados. El descenso de gradiente ajusta los pesos para reducir la pérdida.|Mạng bắt đầu với trọng số ngẫu nhiên và học từ 3.000 mẫu có nhãn. Sau mỗi lần đoán, thuật toán hạ gradient chỉnh trọng số để giảm mất mát.
Watch the 32 weight maps develop stroke patterns. The graph tracks loss and accuracy as training proceeds.|32枚の重み画像に筆跡が現れる様子を観察しましょう。グラフで損失と正解率の変化を確認できます。|가중치 지도 32개에서 획 모양이 나타나는 모습을 보세요. 그래프는 학습 중 손실과 정확도를 표시합니다.|32 ağırlık haritasında çizgilerin oluşmasını izleyin. Grafik eğitim boyunca kayıp ve doğruluğu gösterir.|Observa cómo surgen trazos en los 32 mapas de pesos. La gráfica sigue la pérdida y los aciertos.|Quan sát hình nét viết xuất hiện trong 32 bản đồ trọng số. Đồ thị ghi lại mất mát và độ chính xác.
The learning rate sets the step size. Small steps learn slowly. Very large steps can overshoot. Pause training and test a digit of your own.|学習率が一歩の大きさを決めます。小さいと遅く、大きすぎると飛び越します。一時停止して自分の数字を試しましょう。|학습률은 보폭을 정합니다. 작으면 느리고 너무 크면 지나칩니다. 멈추고 내 손글씨로 시험하세요.|Öğrenme oranı adım büyüklüğüdür. Küçükse yavaş öğrenir, çok büyükse hedefi aşabilir. Duraklatıp el yazınızı deneyin.|La tasa de aprendizaje fija el paso. Un paso pequeño es lento y uno excesivo puede pasarse del mínimo. Pausa y prueba tu letra.|Tốc độ học quyết định độ dài bước. Bước nhỏ học chậm, bước quá lớn có thể vượt đích. Tạm dừng và thử chữ số của bạn.
A convolutional network slides a 5 × 5 filter across the image. Its response at each position forms a feature map that locates a particular stroke.|畳み込みでは5×5のフィルターを画像上で動かします。各位置での反応から、特定の筆跡の場所を表す特徴マップができます。|합성곱 신경망은 5×5 필터를 이미지 위로 이동합니다. 각 위치의 반응을 모은 특성 맵이 특정 획의 위치를 나타냅니다.|Evrişimli ağ, 5 × 5 filtreyi resimde kaydırır. Her konumdaki yanıt belirli bir çizgiyi bulmaya yarayan özellik haritasını oluşturur.|La red convolucional desplaza un filtro de 5 × 5 sobre la imagen. Sus respuestas forman un mapa que localiza un trazo.|Mạng tích chập trượt bộ lọc 5 × 5 qua ảnh. Phản hồi ở từng vị trí tạo bản đồ đặc trưng để tìm một kiểu nét viết.
Six filters find basic strokes. Max pooling keeps the largest response from each 2 × 2 region. Twelve deeper filters combine these features before classification.|6個のフィルターで基本の線を探し、2×2領域の最大値を残します。次の12個のフィルターがそれらを組み合わせ、数字を判定します。|필터 6개가 기본 획을 찾고 최대 풀링이 2×2 영역의 최댓값을 남깁니다. 두 번째 필터 12개가 특성을 결합합니다.|Altı filtre temel çizgileri bulur. Maksimum havuzlama her 2 × 2 alandaki en büyük değeri korur. Sonraki on iki filtre özellikleri birleştirir.|Seis filtros buscan trazos básicos. El agrupamiento máximo conserva el mayor valor de cada región de 2 × 2. Otros doce filtros combinan estas características.|Sáu bộ lọc tìm nét cơ bản. Lấy cực đại trên mỗi vùng 2 × 2 để thu nhỏ ảnh. Mười hai bộ lọc sau kết hợp các đặc trưng đó.
Run the scan and select a feature map to inspect its filter. Compare the model size and accuracy with the multilayer network.|走査を再生し、特徴マップを選んでフィルターを観察します。多層ネットワークと規模や正解率を比較しましょう。|스캔을 재생하고 특성 맵을 선택해 필터를 살펴보세요. 다층 신경망과 크기 및 정확도를 비교하세요.|Taramayı başlatın ve filtreyi görmek için bir harita seçin. Ağın büyüklüğünü ve doğruluğunu çok katmanlı ağla karşılaştırın.|Inicia el barrido y selecciona un mapa para examinar el filtro. Compara tamaño y aciertos con la red multicapa.|Chạy quét và chọn bản đồ để xem bộ lọc. So sánh kích thước và độ chính xác với mạng nhiều lớp.
Rotate the digit, shift it to a corner or add noise. Compare the confidence of the two models as their input moves away from familiar handwriting.|数字を回転、移動したりノイズを加えたりします。学習した筆跡と異なる入力で、二つのモデルの確信度を比べましょう。|숫자를 돌리거나 모서리로 옮기거나 잡음을 넣어보세요. 익숙한 입력과 달라질 때 두 모델의 신뢰도를 비교하세요.|Rakamı döndürün, köşeye taşıyın veya gürültü ekleyin. Alışılmış el yazısından uzaklaştıkça modellerin güvenini karşılaştırın.|Gira el dígito, muévelo a un rincón o añade ruido. Compara la confianza de los modelos al apartarse de las muestras habituales.|Xoay số, dịch vào góc hay thêm nhiễu. So sánh độ tin cậy của hai mô hình khi đầu vào khác dần chữ viết quen thuộc.
Browse real errors from the test set. Then draw a letter or a face. The network must pick a digit even when none of its ten choices fits.|テストで実際に間違えた数字を見ましょう。文字や顔を描いても、出力は必ず0〜9のどれかです。|테스트에서 실제로 틀린 표본을 보세요. 글자나 얼굴을 그려도 신경망은 열 숫자 중 하나를 골라야 합니다.|Test kümesindeki gerçek hataları inceleyin. Bir harf veya yüz çizin. Ağ, hiçbiri uymasa bile on rakamdan birini seçer.|Examina errores reales de prueba. Dibuja una letra o una cara. La red debe elegir un dígito aunque ninguno encaje.|Xem lỗi thật từ tập kiểm thử. Vẽ một chữ cái hoặc khuôn mặt. Mạng vẫn phải chọn một trong mười chữ số.
Its answers depend on what it learned from. A high confidence score can accompany a wrong answer, so important decisions need human review.|答えは学習データに左右されます。確信度が高くても誤るため、重要な判断には人の確認が必要です。|답은 학습 데이터에 영향을 받습니다. 자신 있게 틀릴 수도 있어 중요한 판단에는 사람의 확인이 필요합니다.|Yanıtlar eğitim verilerine bağlıdır. Yüksek güven yanlış bir yanıta da eşlik edebilir. Önemli kararlar insan denetimi gerektirir.|Las respuestas dependen de los datos de entrenamiento. Puede equivocarse con gran confianza. Las decisiones importantes requieren revisión humana.|Câu trả lời phụ thuộc dữ liệu đã học. Mô hình có thể đoán sai với độ tin cậy cao, nên quyết định quan trọng cần con người kiểm tra.
`);

addCopy(CHAPTERS.flatMap(c => c.tasks), `
Write a digit on the pad|数字を手書きする|숫자 쓰기|Bir rakam yaz|Escribe un dígito|Viết một chữ số
Watch preprocessing|前処理を見る|전처리 보기|Ön işlemeyi izle|Observa el preprocesamiento|Xem tiền xử lý
Lower the resolution to 7 × 7|解像度を7×7に下げる|해상도를 7×7로 낮추기|Çözünürlüğü 7 × 7 yap|Reduce la resolución a 7 × 7|Hạ độ phân giải xuống 7 × 7
Paint weights on the tiles|マスに重みを描く|격자에 가중치 칠하기|Karelere ağırlık boya|Pinta pesos en las celdas|Tô trọng số lên các ô
Make a 1 activate the neuron|1に反応させる|1에 뉴런이 켜지게 하기|1 için nöronu etkinleştir|Activa la neurona con un 1|Làm nơ-ron bật khi gặp số 1
Keep it inactive for a 0|0には反応させない|0에는 꺼지게 하기|0 için etkinleşmesin|Evita que lo active un 0|Giữ nơ-ron tắt với số 0
Switch the activation function|活性化関数を切り替える|활성화 함수 바꾸기|Aktivasyon fonksiyonunu değiştir|Cambia la función de activación|Đổi hàm kích hoạt
Write a digit for the network|数字を書いて認識させる|숫자를 써서 인식시키기|Tanıması için bir rakam yaz|Escribe un dígito para la red|Viết số để mạng nhận dạng
Inspect a first-layer neuron|第1層のニューロンを見る|첫 층 뉴런 살펴보기|İlk katmandan bir nöronu incele|Examina una neurona de la primera capa|Xem nơ-ron lớp đầu
Write a different digit|別の数字を書く|다른 숫자 쓰기|Başka bir rakam yaz|Escribe otro dígito|Viết một số khác
Start training|学習を始める|학습 시작하기|Eğitimi başlat|Empieza a entrenar|Bắt đầu huấn luyện
Exceed 90% accuracy|正解率を90%より高くする|정확도 90% 넘기기|%90 doğruluğu aş|Supera el 90% de aciertos|Đạt độ chính xác trên 90%
Try a large learning rate|大きな学習率を試す|큰 학습률 시험하기|Büyük öğrenme oranı dene|Prueba una tasa alta|Thử tốc độ học lớn
Pause and test your handwriting|一時停止して手書きで試す|학습을 멈추고 손글씨 시험하기|Duraklatıp el yazını dene|Pausa y prueba tu escritura|Tạm dừng và thử chữ viết của bạn
Watch the scan|走査を見る|스캔 보기|Taramayı izle|Observa el barrido|Xem quá trình quét
Select a map to see its kernel|特徴マップのカーネルを見る|특성 맵의 커널 살펴보기|Haritanın filtresini incele|Selecciona un mapa y mira su filtro|Chọn bản đồ để xem bộ lọc
Write a digit and watch the maps|数字を書いて特徴マップを観察する|숫자를 쓰고 특성 맵 관찰하기|Rakam yazıp haritaları izle|Escribe un dígito y observa los mapas|Viết số và xem các bản đồ
Rotate a digit until it is misread|回転させて誤認識を起こす|오인식할 때까지 돌리기|Yanılana kadar rakamı döndür|Gira el dígito hasta que falle|Xoay số đến khi nhận sai
Move it to a corner and compare models|隅に移して二つのモデルを比べる|모서리로 옮겨 두 모델 비교하기|Köşeye taşı ve modelleri karşılaştır|Muévelo al rincón y compara modelos|Dịch vào góc và so sánh hai mạng
Inspect errors on the test set|テストでの誤認識を見る|테스트 오인식 살펴보기|Test hatalarını incele|Examina errores del conjunto de prueba|Xem lỗi trên tập kiểm thử
`);

addRows(`
三维的神经网络|Explore the 3D network|3Dネットワーク|3D 신경망|3B ağı incele|Explora la red 3D|Khám phá mạng 3D
结果在这里|Read the result|結果を見る|결과 보기|Sonucu oku|Lee el resultado|Xem kết quả
讲解和小任务|Lessons and tasks|解説と課題|설명과 과제|Dersler ve görevler|Lecciones y tareas|Bài học và nhiệm vụ
六个章节|Six chapters|六つの章|여섯 단원|Altı bölüm|Seis capítulos|Sáu chương
暂停训练|Pause training|学習を一時停止|학습 일시 정지|Eğitimi duraklat|Pausar entrenamiento|Tạm dừng huấn luyện
神经网络识数字 · NeuroLab|Reading handwritten digits · NeuroLab|手書き数字認識 · NeuroLab|손글씨 숫자 인식 · NeuroLab|El yazısı rakam tanıma · NeuroLab|Reconocer dígitos · NeuroLab|Nhận dạng chữ số · NeuroLab
一张 28×28 的图，在计算机里就是 784 个数|A 28 × 28 image is 784 numbers.|28×28の画像は784個の数です。|28×28 이미지는 숫자 784개입니다.|28 × 28 resim 784 sayıdır.|Una imagen de 28 × 28 son 784 números.|Ảnh 28 × 28 là 784 con số.
每个像素乘上一个权重，加起来再加偏置，超过 0 就“点亮”|Multiply each pixel by a weight, sum the products, add the bias and apply the activation.|各画素に重みを掛け、和にバイアスを加え、活性化関数を通します。|각 픽셀에 가중치를 곱해 합산하고 편향을 더한 뒤 활성화 함수를 적용합니다.|Pikselleri ağırlıklarla çarp, topla, sapmayı ekle ve aktivasyonu uygula.|Pondera los píxeles, suma, añade el sesgo y aplica la activación.|Nhân điểm ảnh với trọng số, cộng lại, thêm độ chệch rồi kích hoạt.
784 → 32 → 16 → 10：一层层组合，从笔画到数字|784 → 32 → 16 → 10 · From strokes to digits, layer by layer.|784 → 32 → 16 → 10：層を重ねて筆跡から数字へ。|784 → 32 → 16 → 10 · 층을 거쳐 획에서 숫자로.|784 → 32 → 16 → 10 · Çizgilerden rakamlara.|784 → 32 → 16 → 10 · De trazos a dígitos.|784 → 32 → 16 → 10 · Từ nét viết đến chữ số.
从随机的权重开始，看一个例子、改一点点|Start with random weights and adjust them with each example.|ランダムな重みを例ごとに少しずつ調整します。|무작위 가중치를 예제마다 조금씩 바꿉니다.|Rastgele ağırlıkları her örnekle biraz değiştir.|Ajusta los pesos aleatorios con cada ejemplo.|Chỉnh trọng số ngẫu nhiên từng chút sau mỗi mẫu.
一个 5×5 的小窗口扫过整张图，到处寻找同一种笔画|A 5 × 5 window scans for strokes.|5×5の窓が筆跡を探します。|5×5 창이 획을 찾습니다.|5 × 5 pencere çizgileri arar.|Una ventana de 5 × 5 busca trazos.|Cửa sổ 5 × 5 dò tìm nét viết.
拖动画权重。再点一次画笔，可旋转视角。|Drag to paint weights. Select the brush again to rotate the view.|ドラッグで重みを描きます。もう一度ブラシを選ぶと回転できます。|드래그하여 가중치를 칠하세요. 브러시를 다시 선택하면 회전할 수 있습니다.|Sürükleyerek ağırlıkları boyayın. Görünümü döndürmek için fırçayı tekrar seçin.|Arrastra para pintar pesos. Vuelve a elegir el pincel para girar la vista.|Kéo để tô trọng số. Chọn lại cọ để xoay góc nhìn.
换个角度、挪个位置，置信度就崩了|Changing the angle or position can change the prediction.|角度や位置が変わると予測も変わります。|각도나 위치를 바꾸면 예측도 달라질 수 있습니다.|Açı veya konum değişince tahmin de değişebilir.|Cambiar el ángulo o la posición puede alterar la predicción.|Đổi góc hoặc vị trí có thể làm dự đoán thay đổi.
`);

addCopy(TOUR.map(step => step.text), `
Write a digit from 0 to 9 with your mouse or finger. Clear the pad to start again, or load a real handwriting sample.|マウスや指で0〜9を書きます。消去して書き直したり、手書き例を選んだりできます。|마우스나 손가락으로 0~9를 쓰세요. 지우고 다시 쓰거나 실제 손글씨 표본을 불러올 수 있습니다.|Fare veya parmağınızla 0–9 arasında bir rakam yazın. Alanı temizleyebilir ya da gerçek bir örnek seçebilirsiniz.|Escribe del 0 al 9 con el ratón o el dedo. Borra para empezar de nuevo o carga una muestra real.|Dùng chuột hoặc ngón tay viết một số từ 0 đến 9. Xóa để viết lại hay chọn mẫu viết thật.
Drag to rotate and scroll to zoom. Follow the signal through the layers and select a neuron or feature map to inspect it.|ドラッグで回転、ホイールで拡大縮小します。信号を追い、ニューロンや特徴マップを選びます。|드래그로 회전하고 휠로 확대합니다. 신호를 따라 뉴런이나 특성 맵을 선택하세요.|Sürükleyerek döndürün, tekerlekle yakınlaştırın. Sinyali izleyip bir nöron veya harita seçin.|Arrastra para girar y usa la rueda para acercar. Sigue la señal y selecciona neuronas o mapas.|Kéo để xoay, cuộn để thu phóng. Theo dõi tín hiệu và chọn nơ-ron hay bản đồ đặc trưng.
The large number shows the prediction. The ten bars show the probability of each digit.|大きな数字は予測、10本の棒は各数字の確率です。|큰 숫자가 예측이고 막대 10개는 각 숫자의 확률입니다.|Büyük rakam tahmin, on çubuk rakamların olasılıklarıdır.|El número grande es la predicción. Las diez barras indican probabilidades.|Số lớn là dự đoán. Mười cột là xác suất của từng chữ số.
Open the explanation for the lesson and tasks. Completed tasks are marked. Use the actions below to try the experiment.|解説を開いて課題を確認します。完了した項目に印が付き、下の操作で実験できます。|설명을 열어 과제를 확인하세요. 완료하면 표시되며 아래 버튼으로 실험할 수 있습니다.|Dersi ve görevleri görmek için açıklamayı açın. Tamamlananlar işaretlenir. Alttaki işlemlerle deneyin.|Abre la explicación para ver las tareas. Se marcan al completarse. Usa los controles de abajo para experimentar.|Mở giải thích để xem nhiệm vụ. Mục hoàn thành sẽ được đánh dấu. Dùng các nút bên dưới để thử.
Explore the six chapters in order, or jump directly to any experiment.|六つの章を順に進むことも、好きな実験を選ぶこともできます。|여섯 단원을 순서대로 보거나 원하는 실험을 선택하세요.|Altı bölümü sırayla inceleyin veya bir deneye geçin.|Recorre los seis capítulos en orden o salta al experimento que quieras.|Xem lần lượt sáu chương hoặc chuyển ngay đến thí nghiệm bất kỳ.
`);
addRows(`
激活函数曲线与当前输出|Activation curve and output|活性化曲線と出力|활성화 곡선과 출력|Aktivasyon eğrisi ve çıktı|Curva de activación y salida|Đường kích hoạt và đầu ra
输入层|Input layer|入力層|입력층|Girdi katmanı|Capa de entrada|Lớp đầu vào
隐藏层|Hidden layer|隠れ層|은닉층|Gizli katman|Capa oculta|Lớp ẩn
输出层|Output layer|出力層|출력층|Çıktı katmanı|Capa de salida|Lớp đầu ra
池化|Pooling|プーリング|풀링|Havuzlama|Agrupamiento|Gộp
卷积|Convolution|畳み込み|합성곱|Evrişim|Convolución|Tích chập
个像素|pixels|画素|픽셀|piksel|píxeles|điểm ảnh
像素|pixels|画素|픽셀|piksel|píxeles|điểm ảnh
个样本/秒|samples/s|例/秒|표본/초|örnek/sn|muestras/s|mẫu/giây
样本|samples|例|표본|örnek|muestras|mẫu
训练数据：$1 张带答案的手写数字；第 $2 轮|$1 labeled digits · epoch $2|正解付き $1 例 · 第 $2 周|숫자 표본 $1개 · $2회차|$1 etiketli örnek · tur $2|$1 dígitos etiquetados · época $2|$1 mẫu có nhãn · lượt $2
隐藏层 1 · 第 $1 个神经元|Hidden layer 1 · neuron $1|隠れ層1 · ニューロン $1|은닉층 1 · 뉴런 $1|Gizli katman 1 · nöron $1|Capa oculta 1 · neurona $1|Lớp ẩn 1 · nơ-ron $1
第 $1 层 · 第 $2 个卷积核|Layer $1 · kernel $2|第 $1 層 · カーネル $2|$1층 · 커널 $2|Katman $1 · filtre $2|Capa $1 · filtro $2|Lớp $1 · bộ lọc $2
它认成了 $1|Predicted $1|予測は $1|예측은 $1|Tahmin: $1|Predicción: $1|Dự đoán $1
真值是 $1，置信度 $2。错例 $3 / $4|Label $1 · confidence $2 · error $3 / $4|正解 $1 · 確信度 $2 · 誤認識 $3 / $4|정답 $1 · 신뢰도 $2 · 오류 $3 / $4|Etiket $1 · güven $2 · hata $3 / $4|Etiqueta $1 · confianza $2 · error $3 / $4|Nhãn $1 · độ tin cậy $2 · lỗi $3 / $4
第 $1 个卷积核的 $2 个 5 × 5 权重切片|Kernel $1 · $2 weight maps of size 5 × 5|カーネル $1 · 5×5の重み $2 枚|커널 $1 · 5×5 가중치 맵 $2개|Filtre $1 · $2 adet 5 × 5 harita|Filtro $1 · $2 mapas de 5 × 5|Bộ lọc $1 · $2 bản đồ 5 × 5
上方的 28 × 28 权重图显示它在寻找的笔画。输入层的蓝色位置支持激活，橙色位置抑制激活。|The 28 × 28 map shows the strokes this neuron responds to. Blue supports activation and orange suppresses it.|28×28の重み画像は反応する筆跡を示します。青は促進、橙は抑制です。|28×28 지도는 반응하는 획을 보여줍니다. 파란색은 활성화를 지지하고 주황색은 억제합니다.|28 × 28 harita nöronun aradığı çizgiyi gösterir. Mavi destekler, turuncu baskılar.|El mapa de 28 × 28 muestra los trazos que busca. El azul activa y el naranja inhibe.|Bản đồ 28 × 28 cho biết nét nơ-ron tìm kiếm. Màu xanh kích thích, màu cam ức chế.
蓝色权重增强对应笔画的响应，橙色权重减弱响应。|Blue weights strengthen the response to a stroke. Orange weights weaken it.|青い重みは反応を強め、橙の重みは弱めます。|파란 가중치는 반응을 강화하고 주황색은 약화합니다.|Mavi ağırlıklar yanıtı güçlendirir, turuncular zayıflatır.|Los pesos azules refuerzan la respuesta y los naranjas la atenúan.|Trọng số xanh tăng phản hồi, trọng số cam giảm phản hồi.
每个 5 × 5 切片作用于一个输入通道，六个通道的结果相加。|Each 5 × 5 slice acts on one input channel. The six results are summed.|5×5の各断面は一つの入力チャネルに作用し、6個の結果を合計します。|5×5 조각이 입력 채널 하나씩에 작용하고 여섯 결과를 더합니다.|Her 5 × 5 dilim bir giriş kanalına uygulanır. Altı sonuç toplanır.|Cada sección de 5 × 5 actúa sobre un canal. Se suman los seis resultados.|Mỗi lát 5 × 5 tác động lên một kênh đầu vào. Sáu kết quả được cộng lại.
正在查看测试集…|Checking the test set…|テストデータを確認中…|테스트 데이터 확인 중…|Test kümesi inceleniyor…|Comprobando el conjunto de prueba…|Đang kiểm tra tập thử…
`);

const templates = [...phrases.keys()].filter(key => key.includes("$1")).map(key => {
  const parts = key.split(/\$\d+/g);
  const pattern = parts.map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\d.%,−-]+)");
  return [new RegExp("^" + pattern + "$"), key];
});

const initial = new URLSearchParams(location.search).get("lang") || localStorage.getItem("neuro:language");
export let language = Object.hasOwn(languages, initial) ? initial : "zh-CN";

export function translate(source) {
  if (language === "zh-CN" || !/[\u3400-\u9fff]/.test(source)) return source;
  if (language === "zh-Hant") return traditional(source);
  const key = source.trim();
  const column = columns.indexOf(language);
  const exact = phrases.get(key)?.[column];
  if (exact) return source.replace(key, () => exact);
  for (const [pattern, template] of templates) {
    const match = key.match(pattern);
    if (match) return phrases.get(template)[column].replace(/\$(\d+)/g, (_, n) => match[n]);
  }
  // Numbered layer captions and quantities share the same units as the controls.
  return source.replace(/隐藏层|卷积|个像素|个样本\/秒|像素|样本/g, unit => phrases.get(unit)[column]);
}

// The diagrams and HUD generate short-lived text nodes independently. Keep their
// source strings so changing language also updates the currently active experiment.
const originals = new WeakMap();
function localizeNode(node) {
  if (node.nodeType !== Node.TEXT_NODE || node.parentElement?.closest(".lang")) return;
  const old = originals.get(node);
  const source = old?.result === node.data ? old.source : node.data;
  if (!/[\u3400-\u9fff]/.test(source)) return;
  const result = translate(source);
  originals.set(node, { source, result });
  if (node.data !== result) node.data = result;
}
const originalAttributes = new WeakMap();
function localizeTree(root) {
  if (root.nodeType === Node.TEXT_NODE) return localizeNode(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) localizeNode(walk.currentNode);
  for (const element of [root, ...root.querySelectorAll("[aria-label],[title]")]) {
    for (const name of ["aria-label", "title"]) {
      if (!element.hasAttribute(name)) continue;
      const saved = originalAttributes.get(element) ?? {};
      const source = saved[name] ?? element.getAttribute(name);
      if (!/[\u3400-\u9fff]/.test(source)) continue;
      saved[name] = source;
      originalAttributes.set(element, saved);
      element.setAttribute(name, translate(source));
    }
  }
}

let observer;
export function applyLanguage(id) {
  if (!Object.hasOwn(languages, id)) return;
  language = id;
  document.documentElement.lang = id;
  document.title = translate("神经网络识数字 · NeuroLab");
  const app = document.getElementById("app");
  observer?.disconnect();
  localizeTree(app);
  if (id !== "zh-CN") {
    observer ??= new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData") localizeNode(record.target);
        else for (const node of record.addedNodes) localizeTree(node);
      }
    });
    observer.observe(app, { childList: true, subtree: true, characterData: true });
  }
}
