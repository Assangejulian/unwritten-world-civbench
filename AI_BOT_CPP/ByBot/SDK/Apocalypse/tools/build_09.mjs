// 用游戏官方编译通道编译 09_apocalypse.cpp（生成 bin/*.exe + 元数据指纹）
// 用法: node AI_BOT_CPP/ByBot/SDK/Apocalypse/tools/build_09.mjs
import {compileDriver, driverInfo} from '../../../../../src/drivers.mjs';

const file = '09_apocalypse.cpp';
console.log('before:', await driverInfo(file));
const info = await compileDriver(file, true);
console.log('after:', info);
