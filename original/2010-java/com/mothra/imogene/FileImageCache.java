/**
 * 
 */
package com.mothra.imogene;

//import java.awt.MediaTracker;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.util.HashMap;

import javax.imageio.ImageIO;

//import javax.swing.JComponent;
//import javax.swing.JPanel;

/**
 * Avoid reading in the same file hundreds of times - cache the images! One
 * global one...
 * 
 * @author Harley Davis
 * 
 */
public class FileImageCache {

	private static SoftHashMap<String, BufferedImage> _map = new SoftHashMap<String, BufferedImage>(
			20);

	// private JComponent _comp = new JPanel();

	public static BufferedImage get(File file) {
		String path = file.getAbsolutePath();
		synchronized (_map) {
			BufferedImage result = _map.get(path);
			if (result == null) {
				try {
					result = ImageIO.read(file);
					if (result == null) {
						Util.error("No image reader for file: " + file);
					}
				} catch (IOException e) {
					Util.error("Problem reading image: " + e);
				}
				if (result != null) {
					_map.put(path, result);
				}
			}
			return result;
		}
	}

	public static void clear() {
		_map.clear();
	}

}
