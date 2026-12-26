import type { Sensor } from "./model";
export const services = {
  "Heart rate": 0x180d,
  "Speed / cadence": 0x1816,
  Power: 0x1818,
};
export type Device = keyof typeof services;
export async function connect(
  kind: Device,
  wheel: number,
  emit: (s: Sensor) => void,
  disconnect: () => void,
) {
  const service = services[kind];
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [service] }],
  });
  const server = await device.gatt!.connect();
  try {
    const characteristic = await (
      await server.getPrimaryService(service)
    ).getCharacteristic(
      { "Heart rate": 0x2a37, "Speed / cadence": 0x2a5b, Power: 0x2a63 }[kind],
    );
    let previousWheel: number[] | undefined,
      previousCrank: number[] | undefined;
    const rate = (
      last: number[] | undefined,
      current: number[],
      mod: number,
      frequency: number,
    ) => {
      if (!last) return;
      const seconds = ((current[1] - last[1] + 65536) % 65536) / frequency;
      return seconds ? ((current[0] - last[0] + mod) % mod) / seconds : 0;
    };
    characteristic.oncharacteristicvaluechanged = () => {
      const v = characteristic.value!;
      const flags = v.getUint8(0);
      if (kind === "Heart rate")
        emit({ heart: flags & 1 ? v.getUint16(1, true) : v.getUint8(1) });
      if (kind === "Power") emit({ power: v.getInt16(2, true) });
      if (kind === "Speed / cadence") {
        const data: Sensor = {};
        let offset = 1;
        if (flags & 1) {
          const current = [v.getUint32(1, true), v.getUint16(5, true)];
          const hz = rate(previousWheel, current, 2 ** 32, 1024);
          if (hz != null && hz * wheel < 40000)
            data.wheelSpeed = (hz * wheel) / 1000;
          previousWheel = current;
          offset = 7;
        }
        if (flags & 2) {
          const current = [
            v.getUint16(offset, true),
            v.getUint16(offset + 2, true),
          ];
          const hz = rate(previousCrank, current, 65536, 1024);
          if (hz != null && hz < 5) data.cadence = hz * 60;
          previousCrank = current;
        }
        emit(data);
      }
    };
    await characteristic.startNotifications();
    device.addEventListener("gattserverdisconnected", disconnect, {
      once: true,
    });
    return () => server.disconnect();
  } catch (e) {
    server.disconnect();
    throw e;
  }
}
