// 编译任意 players/*.cpp（官方通道）: node AI_BOT_CPP/Tools/build_one.mjs <file>
import {compileDriver, driverInfo} from '../../src/drivers.mjs';
const file = process.argv[2];
console.log(await compileDriver(file, true));
console.log(await driverInfo(file));
