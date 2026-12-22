'use strict';
// Nội dung giúp khách tìm thấy web trên Google: trang theo nhóm khách, bài Mẹo bếp, thông tin từng món.
// Thêm bài mới: thêm một phần tử vào `pages` hoặc `posts`; trang và sitemap tự cập nhật.
// `items` là slug mặt hàng; món nào đã ẩn hoặc đổi slug thì tự bỏ qua. {kg} = mức kg miễn phí vận chuyển.

const pages = [
  {
    slug: 'cung-cap-rau-cu-nha-hang', updated: '2026-12-22', nav: 'Rau củ cho nhà hàng, quán ăn',
    title: 'Cung cấp rau củ cho nhà hàng, quán ăn',
    description: 'Hưng Thịnh Food giao rau củ, nấm, rau thơm sỉ cho nhà hàng, quán ăn tại Thành phố Hồ Chí Minh. Nhận đơn đến 24h, sáng hôm sau có hàng, miễn phí vận chuyển đơn từ {kg}kg.',
    lead: 'Đặt một đơn cho cả rau ăn lá, củ quả, nấm và rau thơm. Nhắn trước 24h, sáng hôm sau hàng tới bếp.',
    sections: [
      { h: 'Đặt hàng sau khi đóng ca', p: ['Nhiều quán chỉ biết cần gì khi đã kiểm kho cuối ngày. Hưng Thịnh nhận đơn đến 24h, nên bếp trưởng có thể đếm lại tủ mát rồi mới nhắn Zalo. Hàng được chọn ngay trong đêm ở chợ đầu mối Thủ Đức và giao theo giờ hẹn với từng bếp.'] },
      { h: 'Giá xem trước, đối chiếu được', p: ['Đơn giá từng món được niêm yết trên bảng giá, có ghi ngày cập nhật. Bạn có thể tải bản Excel để tính giá vốn món ăn, rồi đối chiếu với phiếu giao hàng. Giá chốt là giá xác nhận khi đặt đơn.'] },
      { h: 'Khi hàng chưa đạt', ul: ['Thiếu ký: bù ngay chuyến sau.', 'Rau dập, héo khi nhận: đổi hoặc trừ tiền.', 'Khách quen: thanh toán theo tuần, có hóa đơn và biên bản giao nhận.'] },
    ],
    items: ['rau-muong-nuoc-nguyen-bo', 'cai-ngot-cat-goc', 'ca-chua-nguyen-trai', 'dua-leo', 'hanh-tay', 'ca-rot', 'hanh-la-lam-sach', 'nam-kim-cham-2'],
    faq: [
      ['Quán nhỏ, đơn dưới {kg}kg có giao không?', 'Có. Đơn từ {kg}kg được miễn phí vận chuyển, đơn nhỏ hơn được báo phí khi xác nhận.'],
      ['Có xuất hóa đơn VAT không?', 'Có. Bạn gửi thông tin công ty khi đặt đơn đầu tiên.'],
      ['Có đặt được rau gọt, cắt sẵn không?', 'Có. Bảng giá có nhóm rau củ đã gọt vỏ, cắt hạt lựu, cắt sợi, cắt lát. Bạn ghi rõ kiểu cắt khi đặt.'],
    ],
  },
  {
    slug: 'cung-cap-rau-cu-bep-an-cong-nghiep', updated: '2026-12-22', nav: 'Rau củ cho bếp ăn, trường học',
    title: 'Cung cấp rau củ cho bếp ăn công nghiệp, trường học',
    description: 'Rau củ sỉ cho bếp ăn công ty, suất ăn công nghiệp và trường học: cân đủ ký, giao đúng giờ, có hóa đơn VAT, miễn phí vận chuyển đơn từ {kg}kg.',
    lead: 'Bếp nấu số lượng lớn cần đủ ký và đúng giờ. Hưng Thịnh cân theo đơn, giao bằng xe tải thùng kín, có phiếu giao nhận từng chuyến.',
    sections: [
      { h: 'Lên thực đơn tuần, đặt theo ngày', p: ['Bạn có thể gửi thực đơn cả tuần để hai bên cùng dự trù, sau đó chốt số ký mỗi tối trước 24h theo số suất thực tế. Khi một món lên giá, bạn xem bảng giá để đổi sang loại rau cùng cách nấu.'] },
      { h: 'Bớt việc cho tổ sơ chế', p: ['Các món tốn công như bí đỏ, khoai tây, cà rốt, su su có sẵn loại gọt vỏ và cắt theo cách nấu: cắt cục hầm, cắt lát canh, cắt hạt lựu, cắt sợi xào.'] },
      { h: 'Giấy tờ và đối soát', ul: ['Phiếu giao nhận cho từng chuyến.', 'Hóa đơn VAT.', 'Khách quen thanh toán theo tuần.', 'Bảng giá tải được bằng Excel để làm dự toán.'] },
    ],
    items: ['bap-cai-trang-2', 'bi-do', 'bi-xanh', 'khoai-tay', 'cu-cai-trang', 'su-su-nguyen-trai', 'dau-que', 'gia-song-2'],
    faq: [
      ['Nên đặt bao nhiêu ký rau cho 100 suất?', 'Tùy thực đơn. Bài "Tính lượng rau cho bếp ăn 100 suất" trong mục Mẹo bếp có cách tính từng bước và ví dụ.'],
      ['Giao hàng lúc mấy giờ?', 'Xe chạy cả ngày lẫn đêm. Bạn hẹn giờ nhận khi đặt đơn để tài xế xếp tuyến.'],
      ['Hàng giao thiếu thì xử lý ra sao?', 'Hàng thiếu được bù ngay chuyến sau. Rau dập, héo khi nhận được đổi hoặc trừ tiền.'],
    ],
  },
  {
    slug: 'rau-cu-cat-san', updated: '2026-12-22', nav: 'Rau củ gọt, cắt sẵn',
    title: 'Rau củ gọt vỏ, cắt sẵn cho nhà hàng, bếp ăn',
    description: 'Rau củ gọt vỏ, cắt hạt lựu, cắt sợi, cắt lát theo món nấu; tỏi xay, sả xay, hành tây lột sẵn. Giao sáng sớm tại Thành phố Hồ Chí Minh, xem giá từng món.',
    lead: 'Chọn kiểu cắt theo món nấu: cắt cục để hầm, cắt lát để nấu canh, cắt sợi để xào, cắt hạt lựu cho súp và cơm chiên.',
    sections: [
      { h: 'Khi nào nên mua loại cắt sẵn?', p: ['So giá theo ký thành phẩm, đừng so theo ký mua vào. Củ nguyên mất một phần trọng lượng khi gọt vỏ, bỏ đầu, và tốn giờ công. Hãy cân thử 1 kg trước và sau khi gọt tại bếp của bạn, cộng thêm tiền công, rồi so với giá loại cắt sẵn.'] },
      { h: 'Bảo quản hàng đã cắt', ul: ['Cất ngăn mát ngay khi nhận, để trong hộp hoặc túi kín.', 'Dùng trong ngày là tốt nhất, vì mặt cắt làm rau mất nước nhanh hơn hàng nguyên.', 'Để riêng với thịt, cá sống.', 'Rửa lại và nấu chín trước khi phục vụ.'] },
      { h: 'Cách đặt để khỏi nhầm kiểu cắt', p: ['Ghi đủ ba ý: tên món, kiểu cắt, số ký. Ví dụ: "Cà rốt cắt hạt lựu 5 kg, bí đỏ cắt cục hầm 8 kg". Nếu bếp có cỡ cắt riêng, gửi kèm một tấm hình qua Zalo.'] },
    ],
    items: ['ca-rot-cat-hat-luu-cat-canh-cat-soi-chua-cat-cuc', 'khoai-tay-cat-hat-luu-sup-cat-cuc-ham-cat-lat-chien', 'bi-do-got-vo-cat-cuc-ham-cat-lat-canh-cat-hat-luu', 'su-su-cat-soi-xao-cat-cuc', 'bap-cai-cat-xao-cat-canh-cat-luoc', 'hanh-tay-lot', 'toi-xay', 'sa-xay-2'],
    faq: [
      ['Đặt trước bao lâu?', 'Bạn nhắn trước 24h để nhận hàng sáng hôm sau, giống hàng nguyên.'],
      ['Có thể đặt chung với rau nguyên không?', 'Có. Tất cả tính chung một đơn, từ {kg}kg được miễn phí vận chuyển.'],
    ],
  },
  {
    slug: 'rau-nam-cho-quan-lau', updated: '2026-12-22', nav: 'Rau, nấm cho quán lẩu',
    title: 'Cung cấp rau nhúng lẩu, nấm tươi cho quán lẩu',
    description: 'Rau nhúng lẩu, nấm kim châm, nấm đùi gà, bắp, đậu hũ, bún cho quán lẩu tại Thành phố Hồ Chí Minh. Xem giá từng món, nhận đơn đến 24h.',
    lead: 'Rau nhúng, nấm, bắp, đậu hũ và bún trong cùng một đơn, để quán chỉ phải nhận hàng một lần mỗi sáng.',
    sections: [
      { h: 'Chọn rau theo loại lẩu', ul: ['Lẩu mắm: bông so đũa, bông súng, rau đắng, rau nhút, cà tím.', 'Lẩu Thái: nấm kim châm, rau muống, bắp non, cà chua.', 'Lẩu gà lá giang: lá giang, rau muống, bông bí.', 'Lẩu bò, lẩu nấm: tần ô, cải thảo, nấm đùi gà, nấm đông cô.'] },
      { h: 'Giữ đĩa rau đẹp trong ca tối', p: ['Rau ăn lá nên rửa và để ráo sát giờ mở cửa. Nấm kim châm giữ nguyên gói cho tới khi cần, cắt gốc rồi mới tách. Chia sẵn từng đĩa và phủ kín trong tủ mát thì rau ít héo hơn để thau lớn.'] },
      { h: 'Đặt thêm cho cuối tuần', p: ['Quán thường đông hơn vào thứ Sáu, thứ Bảy và Chủ nhật. Các loại bông theo mùa có hôm về ít, bạn nên nhắn sớm trong ngày để được báo còn hàng hay cần đổi món.'] },
    ],
    items: ['nam-kim-cham-2', 'nam-dui-ga-2', 'nam-dong-co-2', 'tan-o-nguyen', 'cai-thao-da-lat-cat', 'bap-my-2', 'bong-so-dua', 'dau-hu-trang-mieng'],
    faq: [
      ['Có bún, đậu hũ, trứng cút để đặt chung không?', 'Có. Bảng giá có bún tươi, đậu hũ các loại và trứng cút lột vỏ.'],
      ['Rau bông có quanh năm không?', 'Một số loại như bông điên điển, bông so đũa theo mùa. Bạn hỏi qua Zalo trước khi đưa vào thực đơn cố định.'],
    ],
  },
  {
    slug: 'giao-rau-cu-binh-duong', updated: '2026-12-22', nav: 'Giao rau củ Bình Dương',
    title: 'Giao rau củ sỉ khu vực Bình Dương cũ',
    description: 'Hưng Thịnh Food giao rau củ, nấm, trái cây sỉ từ chợ đầu mối Thủ Đức tới nhà hàng, bếp ăn công ty khu vực Bình Dương cũ. Miễn phí vận chuyển đơn từ {kg}kg.',
    lead: 'Hàng đi từ chợ đầu mối Thủ Đức bằng xe tải thùng kín, tới bếp nhà hàng và bếp ăn công ty ở khu vực Bình Dương cũ.',
    sections: [
      { h: 'Trước khi đặt đơn đầu tiên', p: ['Bạn gửi địa chỉ, giờ muốn nhận và số ký dự kiến mỗi ngày qua Zalo. Hưng Thịnh kiểm tra tuyến xe rồi xác nhận giờ giao. Nếu bếp nằm trong khu công nghiệp, hãy báo thêm cổng vào và giờ cho xe tải qua cổng.'] },
      { h: 'Đơn cho bếp ăn công ty', p: ['Bếp nấu theo ca nên chốt số suất vào cuối ngày. Hưng Thịnh nhận đơn đến 24h, sáng hôm sau có hàng. Có hóa đơn VAT và phiếu giao nhận từng chuyến để đối soát.'] },
      { h: 'Phí vận chuyển', p: ['Đơn từ {kg}kg trở lên trong các tuyến của Hưng Thịnh được miễn phí vận chuyển. Đơn nhỏ hơn được báo phí khi xác nhận.'] },
    ],
    items: ['bap-cai-trang-2', 'rau-muong-nuoc-nguyen-bo', 'cai-ngot-cat-goc', 'bi-xanh', 'ca-rot', 'khoai-tay', 'ca-chua-nguyen-trai', 'trung-ga'],
    faq: [
      ['Có giao mỗi ngày không?', 'Có, theo giờ hẹn của từng tuyến.'],
      ['Khu vực của tôi có được giao không?', 'Bạn gửi địa chỉ qua Zalo để được kiểm tra tuyến và báo lại.'],
    ],
  },
];

const posts = [
  {
    slug: 'giu-rau-an-la-tuoi-lau', date: '2026-12-22', nav: '5 bước giữ rau ăn lá tươi lâu',
    title: 'Giữ rau ăn lá tươi lâu trong tủ mát: 5 bước cho bếp',
    description: 'Rau ăn lá mau héo thường do lá dập, rau ướt khi cất và để gần trái chín. 5 bước bảo quản dễ làm cho bếp nhà hàng, bếp ăn.',
    lead: 'Rau ăn lá hỏng nhanh thường vì ba nguyên nhân: lá dập lẫn trong bó, rau còn ướt khi cất và để gần trái chín.',
    sections: [
      { h: '1. Nhặt lá dập ngay khi nhận', p: ['Mở bó ra kiểm tra, bỏ lá úa và lá dập. Lá hỏng để lẫn sẽ làm úng các lá bên cạnh.'] },
      { h: '2. Chưa rửa khi cất', p: ['Nước đọng trong kẽ lá làm rau úng. Chỉ rửa phần chuẩn bị nấu. Nếu rau giao tới còn ướt, trải ra rổ cho ráo trước.'] },
      { h: '3. Bọc giấy, cho vào túi có lỗ', p: ['Giấy hút bớt hơi nước, túi giữ ẩm vừa đủ. Thay giấy khi thấy ướt.'] },
      { h: '4. Để ngăn mát, tránh sát dàn lạnh', p: ['Khoảng 2–4°C phù hợp với đa số rau ăn lá. Lá chạm vào chỗ quá lạnh sẽ bị cháy lạnh, trong và nhũn.'] },
      { h: '5. Để xa trái chín', p: ['Chuối, cà chua chín và nhiều loại trái chín thải khí ethylene, làm rau vàng lá nhanh. Xếp chúng ở ngăn khác.'] },
      { h: 'Đặt vừa đủ dùng', p: ['Cách giữ rau tươi tốt nhất vẫn là nhận hàng mỗi sáng và dùng trong ngày. Ghi ngày nhận lên thùng, dùng thùng cũ trước.'] },
    ],
    items: ['rau-muong-nuoc-nguyen-bo', 'cai-ngot-cat-goc', 'cai-thia', 'mong-toi', 'rau-den-cat-goc', 'cai-bo-xoi-cat-goc'],
  },
  {
    slug: 'giu-rau-thom-khong-bi-tham', date: '2026-12-22', nav: 'Giữ rau thơm không bị thâm',
    title: 'Cách giữ rau thơm tươi, không bị thâm đen',
    description: 'Mỗi loại rau thơm cần một cách giữ: ngò rí, hành lá cắm nước; tía tô, rau răm quấn giấy; húng quế tránh để quá lạnh.',
    lead: 'Rau thơm không giữ chung một cách được. Húng quế sợ lạnh, còn ngò rí lại cần lạnh và ẩm.',
    sections: [
      { h: 'Ngò rí, hành lá', p: ['Cắm gốc vào ly có ít nước, trùm túi lỏng phía trên rồi để ngăn mát. Thay nước mỗi ngày.'] },
      { h: 'Tía tô, rau răm', p: ['Quấn giấy khô, cho vào hộp có nắp, để ngăn mát. Xếp lỏng tay để lá không bị dập.'] },
      { h: 'Húng quế', p: ['Húng quế gặp lạnh quá sẽ thâm đen. Cắm cành vào ly nước, để chỗ thoáng mát, tránh nắng. Nếu bếp quá nóng và phải cất tủ, bọc kỹ và để ngăn ít lạnh nhất.'] },
      { h: 'Rau om, ngò gai', p: ['Giữ nguyên bó, bọc giấy hơi ẩm và để ngăn mát. Chỉ cắt khi nấu vì vết cắt làm mất mùi nhanh.'] },
      { h: 'Áp dụng cho mọi loại', ul: ['Nhặt lá dập trước khi cất.', 'Rửa ngay trước khi dùng, để thật ráo.', 'Không đè vật nặng lên rau thơm.'] },
    ],
    items: ['rau-hung-que', 'rau-tia-to-2', 'rau-ram', 'ngo-ri-nguyen-bo', 'hanh-la-lam-sach', 'rau-om'],
  },
  {
    slug: 'tinh-luong-rau-bep-an-100-suat', date: '2026-12-22', nav: 'Tính lượng rau cho 100 suất ăn',
    title: 'Tính lượng rau cho bếp ăn 100 suất: cách làm và ví dụ',
    description: 'Cách tính số ký rau củ cần mua cho 100 suất ăn: định lượng mỗi suất, tỷ lệ hao khi sơ chế, phần dự phòng, kèm ví dụ tính sẵn.',
    lead: 'Công thức: số suất nhân định lượng mỗi suất, chia cho tỷ lệ còn lại sau sơ chế, rồi cộng một ít dự phòng.',
    sections: [
      { h: 'Bước 1: Chốt định lượng mỗi suất', p: ['Định lượng là phần rau đã sơ chế, chưa nấu. Mỗi bếp có mức riêng theo giá suất ăn và khách. Ví dụ dưới đây dùng 100 g rau xào và 40 g rau nấu canh cho một suất.'] },
      { h: 'Bước 2: Cân tỷ lệ hao của bếp mình', p: ['Lấy 1 kg rau, nhặt và gọt như bình thường rồi cân lại. Nếu còn 800 g, tỷ lệ còn lại là 0,8. Rau có gốc và củ gọt vỏ dày sẽ hao nhiều hơn. Hàng cắt sẵn hao rất ít.'] },
      { h: 'Bước 3: Tính', ul: ['Món xào: 100 suất × 100 g = 10 kg đã sơ chế. Chia 0,8 = 12,5 kg cần mua.', 'Món canh: 100 suất × 40 g = 4 kg đã sơ chế. Chia 0,8 = 5 kg cần mua.', 'Tổng: 17,5 kg. Cộng 5% dự phòng = khoảng 18,4 kg.'] },
      { h: 'Bước 4: Sửa theo thực tế', p: ['Ghi lại lượng rau thừa mỗi ngày trong một tuần. Món nào thừa đều thì giảm định lượng món đó, đừng giảm đều tất cả. Các số trong ví dụ chỉ để minh họa cách tính, không phải định mức dinh dưỡng.'] },
    ],
    items: ['bap-cai-trang-2', 'cu-cai-trang', 'bi-do', 'bi-xanh', 'dau-que', 'su-su-nguyen-trai'],
  },
  {
    slug: 'chon-nam-tuoi-cho-mon-lau', date: '2026-12-22', nav: 'Chọn nấm tươi cho món lẩu',
    title: 'Chọn nấm tươi cho món lẩu: nhìn gì, giữ ra sao',
    description: 'Cách chọn nấm kim châm, nấm đùi gà, nấm bào ngư, nấm đông cô tươi cho món lẩu và cách bảo quản nấm trong tủ mát.',
    lead: 'Nấm tươi khô ráo, chắc tay và thơm nhẹ. Nấm nhớt, thâm hoặc có mùi chua thì bỏ, không cố rửa để dùng.',
    sections: [
      { h: 'Nấm kim châm', p: ['Chọn gói cọng trắng đều, đứng, mũ nhỏ còn khép. Gói đọng nhiều nước vàng là hàng đã cũ. Cắt gốc và tách ngay trước khi dọn, nhúng chín kỹ mới ăn.'] },
      { h: 'Nấm đùi gà', p: ['Chọn cây thân trắng, chắc, không mềm ở gốc. Cắt lát dọc dày vừa để giữ độ giòn khi nhúng.'] },
      { h: 'Nấm bào ngư', p: ['Mũ nguyên, mép không rách nát, không ngả vàng nhiều. Nấm này dễ dập nên xếp một lớp, đừng chồng cao.'] },
      { h: 'Nấm đông cô', p: ['Mũ dày, mép cong vào trong, mặt dưới sáng màu. Khứa nhẹ mặt mũ để nấm mau thấm nước lẩu.'] },
      { h: 'Cách giữ', ul: ['Để ngăn mát, trong túi giấy hoặc bao bì gốc.', 'Không ngâm nước và không rửa trước khi cất.', 'Để xa thực phẩm nặng mùi vì nấm dễ ám mùi.', 'Luôn nấu chín trước khi ăn.'] },
    ],
    items: ['nam-kim-cham-2', 'nam-dui-ga-2', 'nam-bao-ngu-trang-2', 'nam-dong-co-2', 'nam-hai-san-2', 'nam-linh-chi-trang-2'],
  },
  {
    slug: 'rau-nhung-lau-theo-tung-loai', date: '2026-12-22', nav: 'Rau nhúng hợp từng loại lẩu',
    title: 'Rau nhúng lẩu: lẩu nào hợp rau nào?',
    description: 'Gợi ý rau nhúng cho lẩu mắm, lẩu Thái, lẩu gà lá giang, lẩu bò và thứ tự nhúng để rau không bị nhũn.',
    lead: 'Nước lẩu đậm thì hợp rau có vị đắng, vị chát. Nước lẩu thanh thì hợp rau ngọt và nấm.',
    sections: [
      { h: 'Lẩu mắm', p: ['Bông so đũa, bông súng, rau đắng, rau nhút và cà tím. Vị đắng nhẹ, giòn của rau làm dịu nước mắm đậm.'] },
      { h: 'Lẩu Thái', p: ['Rau muống, nấm kim châm, bắp non, cà chua. Nước lẩu chua cay nên chọn rau giòn, ít mùi riêng.'] },
      { h: 'Lẩu gà lá giang', p: ['Lá giang tạo vị chua, cho vào nấu cùng nước lẩu. Rau nhúng kèm là rau muống, bông bí.'] },
      { h: 'Lẩu bò', p: ['Tần ô, cải thảo, cải ngọt, củ cải trắng. Củ cải nấu cùng nước dùng cho ngọt, rau lá để khách nhúng.'] },
      { h: 'Nhúng theo thứ tự', ul: ['Trước: bắp, củ cải, nấm dày.', 'Sau: cải thảo, rau muống, bông bí.', 'Cuối cùng: tần ô, rau thơm, chỉ nhúng trong chốc lát.'] },
    ],
    items: ['tan-o-nguyen', 'rau-muong-nuoc-nguyen-bo', 'bong-so-dua', 'bong-bi-2', 'rau-nhut', 'cai-thao-da-lat-cat'],
  },
];

// Thông tin từng món: [cách chọn, cách giữ, món hợp nấu]
const products = {
  'rau-muong-nuoc-nguyen-bo': ['Cọng giòn, bấm gãy được, lá xanh và không có đốm vàng.', 'Để ráo, bọc giấy, cất ngăn mát và dùng trong 1–2 ngày.', 'Xào tỏi, nấu canh chua, nhúng lẩu, luộc chấm chao.'],
  'cai-ngot-cat-goc': ['Lá xanh tươi, cọng mọng nước, vết cắt gốc còn sáng màu.', 'Không rửa trước. Bọc giấy, cho vào túi có lỗ, để ngăn mát.', 'Nấu canh thịt bằm, xào bò, luộc, ăn kèm hủ tiếu.'],
  'cai-thia': ['Bẹ trắng dày, cây chắc, lá không úa vàng.', 'Giữ nguyên cây, bọc giấy và để ngăn mát.', 'Xào dầu hào, xào nấm đông cô, nấu mì, nhúng lẩu.'],
  'bap-cai-trang-2': ['Bắp cuộn chặt, cầm nặng tay, lá ngoài không nứt.', 'Để nguyên bắp nơi mát được nhiều ngày. Đã cắt thì bọc kín mặt cắt, cất ngăn mát.', 'Luộc, xào cà chua, cuốn thịt, nấu canh, làm gỏi gà.'],
  'cai-thao-da-lat-cat': ['Bẹ trắng, mép lá không nhũn, mặt cắt còn khô ráo.', 'Bọc kín, để ngăn mát. Hàng đã cắt nên dùng trong ngày.', 'Nhúng lẩu, nấu canh, xào, làm kim chi.'],
  'mong-toi': ['Lá dày, bóng, ngọn non, thân không dập.', 'Để ráo, bọc giấy, cất ngăn mát và dùng sớm vì lá dễ nhớt.', 'Nấu canh cua, canh tôm, xào tỏi.'],
  'tan-o-nguyen': ['Lá xanh, thơm rõ mùi, cọng non không xơ.', 'Bọc giấy, để ngăn mát, tránh đè nặng vì lá dễ dập.', 'Nhúng lẩu bò, nấu canh cá thác lác, canh thịt bằm.'],
  'bong-cai-xanh-nguyen-bong': ['Bông xanh đậm, hạt khít, chưa trổ vàng, cuống chắc.', 'Bọc hở, để ngăn mát. Bông ngả vàng là đã già.', 'Hấp, luộc, xào tôm, xào bò, nấu súp kem.'],
  'gia-song-2': ['Cọng trắng, mập, giòn, không có mùi chua.', 'Để ngăn mát trong hộp kín, dùng trong ngày là tốt nhất.', 'Ăn kèm phở, bún bò; xào hẹ, xào lòng, làm dưa giá.'],
  'ca-chua-nguyen-trai': ['Vỏ căng, cuống tươi. Trái chín đỏ để nấu sốt, trái còn cứng để cắt lát.', 'Trái chưa chín để nơi thoáng mát. Trái chín hẳn mới cất ngăn mát.', 'Sốt cà, canh chua, riêu cua, salad.'],
  'dua-leo': ['Trái thẳng, da xanh, cầm chắc tay, hai đầu không mềm.', 'Lau khô, bọc giấy, để ngăn ít lạnh. Quá lạnh dưa sẽ nhũn.', 'Ăn sống, làm gỏi, ăn kèm cơm tấm, ngâm chua.'],
  'ca-rot': ['Củ cứng, màu cam đều, không nứt và không mọc rễ con.', 'Bỏ phần lá nếu có, bọc túi, để ngăn mát.', 'Hầm xương, xào, làm đồ chua, ép nước.'],
  'khoai-tay': ['Củ chắc, vỏ khô. Bỏ củ mọc mầm hoặc vỏ xanh.', 'Để nơi tối, khô, thoáng. Không để chung với hành tây.', 'Chiên, hầm, nấu cà ri, nấu súp.'],
  'hanh-tay': ['Vỏ khô, củ cứng, cổ củ khép kín, không mọc mầm.', 'Để nơi khô thoáng. Củ đã cắt thì bọc kín, cất ngăn mát.', 'Xào bò, nấu nước dùng, làm gỏi, trộn salad.'],
  'bi-do': ['Vỏ cứng, cầm nặng tay, cuống khô, ruột vàng cam.', 'Trái nguyên để nơi khô mát. Miếng cắt bỏ ruột, bọc kín, cất ngăn mát.', 'Nấu canh thịt bằm, hầm xương, nấu súp, hấp.'],
  'bi-xanh': ['Vỏ cứng, xanh đều, cầm chắc, không có chỗ mềm.', 'Trái nguyên để nơi mát. Phần đã cắt bọc kín, cất ngăn mát.', 'Nấu canh tôm khô, hầm xương, nhồi thịt.'],
  'bau-2': ['Trái non, vỏ xanh nhạt, bấm nhẹ còn mềm vỏ.', 'Để ngăn mát, dùng trong vài ngày vì bầu mau già.', 'Nấu canh tôm, luộc, xào trứng.'],
  'muop-nguyen-vo': ['Trái thẳng, còn cứng tay, vỏ xanh, không có chỗ dập.', 'Bọc giấy, để ngăn mát và dùng sớm.', 'Nấu canh mồng tơi, xào lòng gà, xào giá.'],
  'kho-qua': ['Gai nở to, vỏ xanh bóng. Trái ngả vàng là đã già.', 'Bọc giấy, để ngăn mát, xa trái chín.', 'Dồn thịt nấu canh, xào trứng, ăn sống với chà bông.'],
  'dau-que': ['Trái thẳng, bẻ giòn, hạt bên trong chưa nổi cộm.', 'Để khô, cho vào túi, cất ngăn mát.', 'Xào bò, xào tỏi, luộc chấm kho quẹt.'],
  'dau-bap': ['Trái non dài vừa, đầu nhọn bẻ gãy được, không thâm.', 'Giữ khô, bọc giấy, để ngăn ít lạnh.', 'Luộc, nướng, nấu canh chua, xào tôm.'],
  'cu-cai-trang': ['Củ nặng tay, vỏ căng, gõ nghe đặc, không bị xốp.', 'Cắt bỏ lá, bọc kín, để ngăn mát.', 'Nấu nước dùng, kho thịt, làm đồ chua.'],
  'su-su-nguyen-trai': ['Trái cứng, vỏ xanh nhạt, chưa nứt mầm ở đuôi.', 'Để nơi thoáng mát hoặc ngăn mát, không cần rửa trước.', 'Luộc, xào tỏi, xào bò, nấu canh xương.'],
  'ot-chuong-do-da-lat': ['Vỏ bóng, căng, cuống còn xanh, cầm nặng tay.', 'Giữ khô, để ngăn mát. Trái đã cắt thì bọc kín.', 'Xào bò, nướng xiên, trộn salad, làm pizza.'],
  'nam-kim-cham-2': ['Cọng trắng, đứng, mũ còn khép, gói không đọng nước vàng.', 'Giữ nguyên gói trong ngăn mát, cắt gốc ngay trước khi dùng.', 'Nhúng lẩu, cuộn bò nướng, xào. Luôn nấu chín kỹ.'],
  'nam-dui-ga-2': ['Thân trắng, chắc tay, gốc không mềm hay ngả vàng.', 'Để ngăn mát trong bao bì gốc hoặc túi giấy.', 'Nướng bơ, xào, nhúng lẩu, kho chay.'],
  'nam-bao-ngu-trang-2': ['Mũ nguyên, ít rách, không nhớt và không có mùi chua.', 'Xếp lỏng, để ngăn mát, không rửa trước.', 'Xào sả ớt, chiên giòn, nấu lẩu gà, nấu cháo.'],
  'nam-rom-nguyen': ['Nấm búp còn khép, chắc, không chảy nước.', 'Dùng trong ngày là tốt nhất vì nấm rơm mau nở và chảy nước.', 'Kho tiêu, nấu canh, xào, kho chung với thịt.'],
  'hanh-la-lam-sach': ['Lá xanh, đứng, phần gốc trắng không nhớt.', 'Để ráo, bọc giấy, cất hộp kín trong ngăn mát.', 'Rắc phở, bún, cháo; làm mỡ hành, chiên trứng.'],
  'rau-hung-que': ['Lá xanh, thơm, không có đốm đen, cành còn tươi.', 'Cắm cành vào ly nước để nơi thoáng mát. Tránh để quá lạnh vì lá thâm đen.', 'Ăn kèm phở, bún bò; nấu lẩu Thái, xào nghêu.'],
  'ngo-ri-nguyen-bo': ['Lá xanh, cọng mảnh, còn rễ và không vàng úa.', 'Cắm gốc vào ly nước, trùm túi lỏng, để ngăn mát.', 'Nêm canh, trộn gỏi, rắc cháo. Rễ dùng nấu nước lẩu Thái.'],
  'sa-cay-2': ['Gốc to, chắc, vỏ ngoài không khô nâu, bẻ ra thơm.', 'Để nơi mát hoặc ngăn mát. Có thể cắt khúc rồi cấp đông.', 'Kho sả ớt, ướp nướng, hấp nghêu, nấu lẩu.'],
  'toi-lot-vo': ['Tép trắng ngà, khô, chắc, không có đốm mốc hay mầm.', 'Cất hộp kín trong ngăn mát, giữ khô. Không ngâm dầu để ở nhiệt độ phòng.', 'Phi thơm, ướp thịt, làm nước chấm.'],
};

module.exports = { pages, posts, products };
