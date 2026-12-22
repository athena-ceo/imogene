/**
 * 
 */
package com.mothra.imogene;

import java.awt.image.BufferedImage;

/**
 * @author Harley Davis
 *
 */
public class ImagePhenotype {
	
	private BufferedImage _image;
	private int _index;
	
	public ImagePhenotype(BufferedImage img, int index) {
		setImage(img);
		setIndex(index);
	}

	/**
	 * @param image the image to set
	 */
	public void setImage(BufferedImage image) {
		_image = image;
	}

	/**
	 * @return the image
	 */
	public BufferedImage getImage() {
		return _image;
	}

	/**
	 * @param index the index to set
	 */
	public void setIndex(int index) {
		_index = index;
	}

	/**
	 * @return the index
	 */
	public int getIndex() {
		return _index;
	}
	
	

}
