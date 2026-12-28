package expo.modules.proximidad

import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.ParcelUuid
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

/**
 * Proximidad por Bluetooth Low Energy para CONTACTANTE.
 * Emite un código temporal de 8 bytes (que cambia cada pocos minutos y no identifica a nadie
 * por sí mismo) y detecta los códigos de otros móviles cercanos. Solo con la app abierta.
 */
class ProximidadModule : Module() {
  companion object {
    // UUID de servicio propio de CONTACTANTE
    val SERVICE: ParcelUuid = ParcelUuid(UUID.fromString("6c3a9e10-5b1f-4c7e-9a52-c0e7a17a7e01"))
    const val EVENT = "onTokenSeen"
  }

  private var advertiseCallback: AdvertiseCallback? = null
  private var scanCallback: ScanCallback? = null

  private val manager: BluetoothManager?
    get() = appContext.reactContext?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager

  override fun definition() = ModuleDefinition {
    Name("Proximidad")
    Events(EVENT)

    Function("isSupported") {
      val adapter = manager?.adapter
      adapter != null && adapter.bluetoothLeAdvertiser != null
    }

    Function("isEnabled") {
      manager?.adapter?.isEnabled == true
    }

    Function("start") { tokenHex: String ->
      startAll(hexToBytes(tokenHex))
    }

    Function("stop") {
      stopAll()
    }

    OnDestroy {
      stopAll()
    }
  }

  @SuppressLint("MissingPermission")
  private fun startAll(token: ByteArray) {
    stopAll()
    val adapter = manager?.adapter ?: throw IllegalStateException("Bluetooth no disponible")
    if (!adapter.isEnabled) throw IllegalStateException("Activa el Bluetooth")

    val advertiser = adapter.bluetoothLeAdvertiser ?: throw IllegalStateException("Este móvil no puede emitir por Bluetooth LE")
    val settings = AdvertiseSettings.Builder()
      .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
      .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
      .setConnectable(false)
      .build()
    val data = AdvertiseData.Builder()
      .setIncludeDeviceName(false)
      .setIncludeTxPowerLevel(false)
      .addServiceData(SERVICE, token)
      .build()
    val adv = object : AdvertiseCallback() {
      override fun onStartFailure(errorCode: Int) {
        android.util.Log.w("Proximidad", "No se pudo emitir: $errorCode")
      }
    }
    advertiser.startAdvertising(settings, data, adv)
    advertiseCallback = adv

    val scanner = adapter.bluetoothLeScanner ?: return
    val filter = ScanFilter.Builder().setServiceData(SERVICE, ByteArray(0), ByteArray(0)).build()
    val scanSettings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build()
    val scan = object : ScanCallback() {
      override fun onScanResult(callbackType: Int, result: ScanResult) {
        val bytes = result.scanRecord?.getServiceData(SERVICE) ?: return
        if (bytes.size != 8) return
        sendEvent(EVENT, mapOf("token" to bytesToHex(bytes), "rssi" to result.rssi))
      }
    }
    scanner.startScan(listOf(filter), scanSettings, scan)
    scanCallback = scan
  }

  @SuppressLint("MissingPermission")
  private fun stopAll() {
    val adapter = manager?.adapter ?: return
    try {
      advertiseCallback?.let { adapter.bluetoothLeAdvertiser?.stopAdvertising(it) }
      scanCallback?.let { adapter.bluetoothLeScanner?.stopScan(it) }
    } catch (e: Exception) {
      android.util.Log.w("Proximidad", "Error al parar: ${e.message}")
    }
    advertiseCallback = null
    scanCallback = null
  }

  private fun hexToBytes(hex: String): ByteArray {
    require(hex.length == 16) { "El código debe tener 16 caracteres hexadecimales" }
    return ByteArray(8) { i -> hex.substring(i * 2, i * 2 + 2).toInt(16).toByte() }
  }

  private fun bytesToHex(bytes: ByteArray): String =
    bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }
}
